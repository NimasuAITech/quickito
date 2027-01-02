import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import {
  can,
  callModel,
  EXTRACTION_SCHEMAS,
  buildExtractionPrompt,
  safeParseCandidate,
} from "@nimasu/qk-shared";
import { createInventoryItem } from "@nimasu/qk-inventory";
import { extractText } from "@/lib/ai/extract-text";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const runtime = "nodejs";
export const maxDuration = 300;

export interface ParsedStockItem {
  code: string;
  name: string;
  type: "raw_material" | "wip" | "finished_good" | "consumable";
  uomCode: string;
  hsn: string;
  gstRate: string;
  standardCost: string;
  sellingPrice: string;
  reorderLevel: string;
  openingQty: string;
}

function normalizeType(raw: unknown): ParsedStockItem["type"] {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("raw")) return "raw_material";
  if (s.includes("wip") || s.includes("progress")) return "wip";
  if (s.includes("consum")) return "consumable";
  return "finished_good";
}

function parseDelimitedLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      inQuote = !inQuote;
    } else if (ch === sep && !inQuote) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function deterministicParseStock(rawText: string): ParsedStockItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));
  if (lines.length === 0) return [];

  const first = lines[0]!;
  const sep = first.includes("\t") ? "\t" : first.includes("|") ? "|" : first.includes(";") ? ";" : ",";
  const rows = lines.map((l) => parseDelimitedLine(l, sep));
  const headerLower = rows[0]!.map((h) => h.toLowerCase());
  const hasHeader = headerLower.some((h) =>
    ["code", "sku", "item", "name", "description", "uom", "unit", "qty", "price", "rate", "hsn"].some((k) => h.includes(k))
  );

  const findCol = (keys: string[]) =>
    hasHeader ? headerLower.findIndex((h) => keys.some((k) => h.includes(k))) : -1;

  const idxCode = findCol(["code", "sku"]);
  const idxName = findCol(["name", "description", "item", "product"]);
  const idxType = findCol(["type", "category"]);
  const idxUom = findCol(["uom", "unit"]);
  const idxHsn = findCol(["hsn", "sac"]);
  const idxGst = findCol(["gst", "tax"]);
  const idxCost = findCol(["cost"]);
  const idxPrice = findCol(["price", "rate", "selling"]);
  const idxReorder = findCol(["reorder", "min"]);
  const idxQty = findCol(["qty", "quantity", "stock", "opening"]);

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const items: ParsedStockItem[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i]!;
    if (r.every((c) => !c)) continue;

    if (hasHeader) {
      const name = (idxName >= 0 ? r[idxName] : r[1] ?? r[0])?.trim() ?? "";
      const code = (idxCode >= 0 ? r[idxCode] : r[0])?.trim() || `SKU-${String(i + 1).padStart(3, "0")}`;
      if (!name) continue;
      items.push({
        code: code.toUpperCase(),
        name,
        type: normalizeType(idxType >= 0 ? r[idxType] : ""),
        uomCode: ((idxUom >= 0 ? r[idxUom] : "PCS") || "PCS").toUpperCase(),
        hsn: (idxHsn >= 0 ? r[idxHsn] : "") ?? "",
        gstRate: (idxGst >= 0 ? r[idxGst] : "18") || "18",
        standardCost: (idxCost >= 0 ? r[idxCost] : "") ?? "",
        sellingPrice: (idxPrice >= 0 ? r[idxPrice] : "") ?? "",
        reorderLevel: (idxReorder >= 0 ? r[idxReorder] : "") ?? "",
        openingQty: (idxQty >= 0 ? r[idxQty] : "") ?? "",
      });
    } else {
      const code = (r.length >= 2 ? r[0] : `SKU-${String(i + 1).padStart(3, "0")}`)?.trim() ?? "";
      const name = (r.length >= 2 ? r[1] : r[0])?.trim() ?? "";
      if (!name) continue;
      items.push({
        code: code.toUpperCase(),
        name,
        type: "finished_good",
        uomCode: (r[2] || "PCS").toUpperCase(),
        hsn: r[3] ?? "",
        gstRate: r[4] || "18",
        standardCost: r[5] ?? "",
        sellingPrice: r[6] ?? "",
        reorderLevel: "",
        openingQty: r[7] ?? "",
      });
    }
  }
  return items;
}

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { tenantUser, qkUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  if (!can(qkUser, "qk:inventory:adjust")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") ?? "";

  // Mode 1: Parse uploaded file (txt, doc, docx, xlsx, xls, csv, pdf)
  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    const useAi = String(form.get("useAi") ?? "true") !== "false";
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "A file is required" }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const { text, warnings } = await extractText(buf, file.type, file.name);
    if (!text || text.trim().length === 0) {
      return NextResponse.json({ items: [], usedAi: false, warnings });
    }

    const aiGatewayEnabled = tenant.activeModules.includes("ai-gateway");
    if (aiGatewayEnabled && useAi) {
      const schema = EXTRACTION_SCHEMAS.product_list;
      const { messages, truncated } = buildExtractionPrompt(schema, text);
      if (truncated) warnings.push("The file was long and only its first part was decoded.");

      const aiCfg = ((tenant.metadata as Record<string, unknown> | undefined)?.aiConfig ?? {}) as {
        baseUrl?: string;
        model?: string;
        apiKey?: string;
      };

      const aiRes = await callModel(messages, {
        tenantId: tenant.id,
        moduleId: "qk-inventory-import",
        userId: qkUser.id,
        baseUrl: aiCfg.baseUrl,
        model: aiCfg.model,
        apiKey: aiCfg.apiKey,
        temperature: 0,
      });

      if (aiRes.aiAvailable) {
        const { fields, warnings: parseWarnings } = safeParseCandidate(aiRes.content, schema);
        const rawItems = Array.isArray(fields.items) ? (fields.items as Record<string, unknown>[]) : [];
        if (rawItems.length > 0) {
          const items: ParsedStockItem[] = rawItems.map((it, idx) => ({
            code: String(it.code || `SKU-${String(idx + 1).padStart(3, "0")}`).trim().toUpperCase(),
            name: String(it.name || "").trim(),
            type: normalizeType(it.type),
            uomCode: String(it.uom || "PCS").trim().toUpperCase(),
            hsn: String(it.hsn ?? "").trim(),
            gstRate: it.gstRate != null ? String(it.gstRate) : "18",
            standardCost: it.standardCost != null ? String(it.standardCost) : "",
            sellingPrice: it.sellingPrice != null ? String(it.sellingPrice) : (it.rate != null ? String(it.rate) : ""),
            reorderLevel: it.reorderLevel != null ? String(it.reorderLevel) : "",
            openingQty: it.openingQty != null ? String(it.openingQty) : "",
          })).filter((x) => x.name.length > 0);

          if (items.length > 0) {
            return NextResponse.json({
              items,
              usedAi: true,
              warnings: [...warnings, ...parseWarnings],
            });
          }
        }
      } else if (aiRes.note) {
        warnings.push(`AI Gateway fallback (${aiRes.note}) — used standard file parser.`);
      }
    }

    const items = deterministicParseStock(text);
    if (items.length === 0) {
      warnings.push("No structured rows found. Add items manually or verify column headers (Code, Name, UoM, Price, Qty).");
    }
    return NextResponse.json({ items, usedAi: false, warnings });
  }

  // Mode 2: Commit reviewed stock items to DB
  const body = (await req.json()) as {
    items?: Partial<ParsedStockItem>[];
    warehouseId?: string | null;
  };
  const rows = (body.items ?? []).filter((it) => it.code?.trim() && it.name?.trim());
  if (rows.length === 0) {
    return NextResponse.json({ error: "At least one item with SKU code and name is required" }, { status: 400 });
  }

  let createdCount = 0;
  const errors: string[] = [];

  for (const row of rows) {
    try {
      await createInventoryItem(tenant.id, tenantUser.id, {
        code: row.code!,
        name: row.name!,
        type: normalizeType(row.type),
        uomCode: row.uomCode ?? "PCS",
        ...(row.hsn?.trim() ? { hsn: row.hsn.trim() } : {}),
        gstRate: row.gstRate || null,
        standardCost: row.standardCost || null,
        sellingPrice: row.sellingPrice || null,
        reorderLevel: row.reorderLevel || null,
        openingQty: row.openingQty || null,
        warehouseId: body.warehouseId ?? null,
        note: "Imported via stock import",
      });
      createdCount += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed";
      errors.push(`${row.code}: ${msg}`);
    }
  }

  if (createdCount > 0) {
    void logAuditEvent({
      tenantId: tenant.id,
      actorUserId: tenantUser.id,
      action: "inventory:bulk_imported",
      moduleId: "qk-inventory",
      resourceType: "qk_item",
      metadata: { createdCount, errorCount: errors.length },
    });
  }

  return NextResponse.json({ createdCount, errors }, { status: createdCount > 0 ? 201 : 400 });
}, { noTimeout: true });
