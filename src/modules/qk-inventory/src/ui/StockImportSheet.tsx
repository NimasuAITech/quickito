"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import {
  Sheet,
  SheetHeader,
  SheetBody,
  SheetFooter,
  useAiGatewayEnabled,
} from "@nimasu/qk-shared/ui-kit";
import { Upload, Sparkles, Plus, Trash2, Loader2, Check } from "lucide-react";
import type { WarehouseOption } from "../index";

interface DraftItem {
  code: string;
  name: string;
  type: "finished_good" | "raw_material" | "wip" | "consumable";
  uomCode: string;
  hsn: string;
  gstRate: string;
  standardCost: string;
  sellingPrice: string;
  reorderLevel: string;
  openingQty: string;
}

const UOM_LIST = ["PCS", "NOS", "KG", "MTR", "SET", "LOT", "BOX"];
const BOX =
  "h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary";

export function StockImportSheet({
  warehouses,
  defaultOpen = false,
  onCloseHref,
}: {
  warehouses: WarehouseOption[];
  defaultOpen?: boolean;
  onCloseHref?: string;
}) {
  const router = useRouter();
  const aiEnabled = useAiGatewayEnabled();
  const fileRef = useRef<HTMLInputElement>(null);
  const defaultWh = warehouses.find((w) => w.isDefault) ?? warehouses[0];

  const [open, setOpen] = useState(defaultOpen);
  const [useAi, setUseAi] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [usedAi, setUsedAi] = useState<boolean | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [warehouseId, setWarehouseId] = useState(defaultWh?.id ?? "");
  const [items, setItems] = useState<DraftItem[]>([]);

  function close() {
    if (onCloseHref) {
      router.push(onCloseHref);
      return;
    }
    setOpen(false);
    setItems([]);
    setWarnings([]);
    setError(null);
    setUsedAi(null);
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setParsing(true);
    setError(null);
    setWarnings([]);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("useAi", aiEnabled && useAi ? "true" : "false");
      const res = await fetch("/api/qk/inventory/import", { method: "POST", body: fd });
      const json = (await res.json()) as {
        items?: DraftItem[];
        usedAi?: boolean;
        warnings?: string[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Failed to read file");
      setItems(json.items ?? []);
      setUsedAi(Boolean(json.usedAi));
      setWarnings(json.warnings ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to read file");
    } finally {
      setParsing(false);
    }
  }

  function updateItem(idx: number, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  async function commitImport() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/qk/inventory/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, warehouseId: warehouseId || null }),
      });
      const json = (await res.json()) as { createdCount?: number; errors?: string[]; error?: string };
      if (!res.ok && !json.createdCount) {
        throw new Error(json.error ?? json.errors?.[0] ?? "Import failed");
      }
      if (json.errors && json.errors.length > 0) {
        setWarnings(json.errors);
      }
      close();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {!defaultOpen && (
        <Button
          type="button"
          variant="outline"
          className="h-9 px-3.5 rounded-lg text-xs font-semibold"
          onClick={() => setOpen(true)}
          data-track="inventory:import"
        >
          <Upload className="h-3.5 w-3.5 mr-1.5" /> Import
        </Button>
      )}

      <Sheet open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <SheetHeader
          eyebrow="Inventory · Bulk Import"
          title="Import stock items"
          description="Upload .txt, .doc, .docx, .xlsx, .xls, or .csv. Review decoded items before saving."
          onClose={close}
        />

        <SheetBody>
          <div className="space-y-4">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.doc,.docx,.xlsx,.xls,.csv,.pdf"
              className="hidden"
              onChange={handleFile}
            />

            <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-5 text-center space-y-3">
              <div className="flex items-center justify-center gap-2 text-sm font-semibold text-foreground">
                <Upload className="h-4 w-4 text-primary" />
                Upload Stock File (.txt, .doc, .docx, .xlsx, .xls, .csv)
              </div>

              {aiEnabled ? (
                <label className="inline-flex items-center gap-2 text-xs text-primary font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useAi}
                    onChange={(e) => setUseAi(e.target.checked)}
                    className="rounded border-border"
                  />
                  <Sparkles className="h-3.5 w-3.5" />
                  Use AI Gateway to decode unstructured text &amp; documents
                </label>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Using standard file parser (enable the <code className="font-mono">ai-gateway</code> module for AI-assisted decoding of unstructured files).
                </p>
              )}

              <div>
                <Button
                  type="button"
                  disabled={parsing}
                  className="qk-btn-primary h-9 px-4 rounded-lg text-xs font-semibold"
                  onClick={() => fileRef.current?.click()}
                >
                  {parsing ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Upload className="h-3.5 w-3.5 mr-1.5" />}
                  {parsing ? "Decoding file…" : "Choose file"}
                </Button>
              </div>
            </div>

            {usedAi !== null && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {usedAi ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-primary font-semibold">
                    <Sparkles className="h-3 w-3" /> Decoded with AI Gateway
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 font-medium">
                    <Check className="h-3 w-3" /> Parsed with standard file reader
                  </span>
                )}
                <span>{items.length} item(s) ready to review</span>
              </div>
            )}

            {error && (
              <div className="rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-xs">
                {error}
              </div>
            )}

            {warnings.length > 0 && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300 space-y-1">
                {warnings.map((w, i) => (
                  <p key={i}>{w}</p>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <label className="text-xs font-semibold block">
                Target warehouse (for opening stock)
                <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className={`${BOX} mt-1`}>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.code})
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 px-3 rounded-lg text-xs font-semibold"
                  onClick={() =>
                    setItems((prev) => [
                      ...prev,
                      {
                        code: `SKU-${String(prev.length + 1).padStart(3, "0")}`,
                        name: "",
                        type: "finished_good",
                        uomCode: "PCS",
                        hsn: "",
                        gstRate: "18",
                        standardCost: "",
                        sellingPrice: "",
                        reorderLevel: "",
                        openingQty: "",
                      },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add row
                </Button>
              </div>
            </div>

            {items.length > 0 && (
              <div className="space-y-2.5">
                {items.map((it, idx) => (
                  <div key={idx} className="rounded-xl border border-border bg-muted/20 p-3 grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      SKU Code *
                      <input
                        value={it.code}
                        onChange={(e) => updateItem(idx, { code: e.target.value.toUpperCase() })}
                        className={`${BOX} mt-1 font-mono uppercase`}
                      />
                    </label>
                    <label className="text-[11px] font-medium text-muted-foreground col-span-2">
                      Item Name *
                      <input
                        value={it.name}
                        onChange={(e) => updateItem(idx, { name: e.target.value })}
                        className={`${BOX} mt-1`}
                      />
                    </label>
                    <label className="text-[11px] font-medium text-muted-foreground">
                      UoM
                      <select
                        value={it.uomCode}
                        onChange={(e) => updateItem(idx, { uomCode: e.target.value })}
                        className={`${BOX} mt-1`}
                      >
                        {Array.from(new Set([it.uomCode, ...UOM_LIST])).map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Opening Qty
                      <input
                        type="number"
                        step="any"
                        value={it.openingQty}
                        onChange={(e) => updateItem(idx, { openingQty: e.target.value })}
                        className={`${BOX} mt-1`}
                      />
                    </label>
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Type
                      <select
                        value={it.type}
                        onChange={(e) => updateItem(idx, { type: e.target.value as DraftItem["type"] })}
                        className={`${BOX} mt-1`}
                      >
                        <option value="finished_good">Finished good</option>
                        <option value="raw_material">Raw material</option>
                        <option value="wip">WIP</option>
                        <option value="consumable">Consumable</option>
                      </select>
                    </label>
                    <label className="text-[11px] font-medium text-muted-foreground">
                      HSN
                      <input
                        value={it.hsn}
                        onChange={(e) => updateItem(idx, { hsn: e.target.value })}
                        className={`${BOX} mt-1`}
                      />
                    </label>
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Selling Price (₹)
                      <input
                        type="number"
                        step="any"
                        value={it.sellingPrice}
                        onChange={(e) => updateItem(idx, { sellingPrice: e.target.value })}
                        className={`${BOX} mt-1`}
                      />
                    </label>
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Std Cost (₹)
                      <input
                        type="number"
                        step="any"
                        value={it.standardCost}
                        onChange={(e) => updateItem(idx, { standardCost: e.target.value })}
                        className={`${BOX} mt-1`}
                      />
                    </label>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="h-9 w-9 grid place-items-center rounded-lg border border-border bg-card hover:text-rose-500"
                        aria-label="Remove row"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SheetBody>

        <SheetFooter>
          <span className="text-xs text-muted-foreground">{items.length} item(s)</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saving || items.length === 0}
              className="qk-btn-primary h-9 px-4 rounded-lg text-xs font-semibold"
              onClick={commitImport}
            >
              {saving ? "Importing…" : `Import ${items.length} item(s)`}
            </Button>
          </div>
        </SheetFooter>
      </Sheet>
    </>
  );
}
