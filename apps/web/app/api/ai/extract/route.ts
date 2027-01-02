import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can, type QkAction } from "@nimasu/qk-shared";
import {
  callModel,
  EXTRACTION_SCHEMAS,
  buildExtractionPrompt,
  safeParseCandidate,
  type DocType,
} from "@nimasu/qk-shared";
import { extractText } from "@/lib/ai/extract-text";
import { withApiGuard } from "@/lib/api-handler";

export const runtime = "nodejs";
export const maxDuration = 300;

const DOC_PERMISSION: Record<DocType, QkAction> = {
  sales_inquiry: "qk:enquiry:create",
  quotation: "qk:quotation:create",
  purchase_order: "qk:purchase:create",
  bom: "qk:bom:create",
  product_list: "qk:master:read",
  work_order: "qk:bom:read",
};

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);

  if (!tenant.activeModules.includes("ai-gateway")) {
    return NextResponse.json({
      data: {
        fields: {},
        confidence: 0,
        warnings: ["AI Gateway module is not enabled for this organization."],
        aiAvailable: false,
      },
    }, { status: 403 });
  }

  const form = await req.formData();
  const docType = String(form.get("docType") || "") as DocType;
  const schema = EXTRACTION_SCHEMAS[docType];
  if (!schema) return NextResponse.json({ error: "Unknown document type" }, { status: 400 });
  const perm = DOC_PERMISSION[docType];
  if (!can(qkUser, perm)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "A file is required" }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());

  const { text, warnings } = await extractText(buf, file.type, file.name);
  if (!text || text.trim().length === 0) {
    return NextResponse.json({ data: { fields: {}, confidence: 0, warnings, aiAvailable: false } });
  }

  const { messages, truncated } = buildExtractionPrompt(schema, text);
  if (truncated) warnings.push("The document was long and only its first part was read.");

  const aiCfg = ((tenant.metadata as Record<string, unknown> | undefined)?.aiConfig ?? {}) as {
    baseUrl?: string;
    model?: string;
    apiKey?: string;
  };

  const result = await callModel(messages, {
    tenantId: tenant.id,
    moduleId: "qk-ai-extract",
    userId: qkUser.id,
    baseUrl: aiCfg.baseUrl,
    model: aiCfg.model,
    apiKey: aiCfg.apiKey,
    temperature: 0,
  });

  if (!result.aiAvailable) {
    return NextResponse.json({
      data: { fields: {}, confidence: 0, warnings: [...warnings, result.note ?? "AI model unavailable — fill the form manually."], aiAvailable: false },
    });
  }

  const { fields, warnings: parseWarnings } = safeParseCandidate(result.content, schema);
  const filledCount = Object.keys(fields).length;
  const confidence = filledCount === 0 ? 0 : Math.min(0.95, 0.5 + filledCount * 0.1);

  return NextResponse.json({
    data: { fields, confidence, warnings: [...warnings, ...parseWarnings], aiAvailable: true },
  });
}, { noTimeout: true });

