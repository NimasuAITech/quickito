"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import { Sheet, SheetHeader, SheetBody, SheetFooter } from "@nimasu/qk-shared/ui-kit";
import { Plus, Trash2, PackageCheck } from "lucide-react";
import type { WarehouseOption } from "../index";

const inputClass =
  "w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export interface ReceivablePoLine { poItemId: string; itemId: string | null; description: string; uom: string | null; remaining: number; }
export interface ReceivablePo { id: string; poNo: string; supplierId: string | null; supplierName: string | null; lines: ReceivablePoLine[]; }

interface LineDraft { poItemId: string; itemId: string | null; description: string; uom: string; qty: string; }

export function GrnForm({ pos, warehouses }: { pos: ReceivablePo[]; warehouses: WarehouseOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaultWh = warehouses.find((w) => w.isDefault)?.id ?? warehouses[0]?.id ?? "";
  const [poId, setPoId] = useState("");
  const [warehouseId, setWarehouseId] = useState(defaultWh);
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([]);

  function reset() {
    setPoId(""); setWarehouseId(defaultWh); setSupplierInvoiceNo(""); setLines([]); setError(null);
  }

  function onPickPo(id: string) {
    setPoId(id);
    const po = pos.find((p) => p.id === id);
    if (!po) { setLines([]); return; }
    // Prefill one line per outstanding PO line, qty = remaining.
    setLines(po.lines.map((l) => ({
      poItemId: l.poItemId,
      itemId: l.itemId,
      description: l.description,
      uom: l.uom ?? "",
      qty: String(l.remaining),
    })));
  }

  function updateLine(i: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  const selectedPo = pos.find((p) => p.id === poId) ?? null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const rows = lines.filter((l) => l.description.trim() && Number(l.qty) > 0);
    if (!warehouseId) { setError("Select a receiving warehouse"); return; }
    if (rows.length === 0) { setError("Enter a received qty on at least one line"); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/qk/purchase/grn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poId: poId || null,
          supplierId: selectedPo?.supplierId ?? null,
          warehouseId,
          supplierInvoiceNo: supplierInvoiceNo || null,
          items: rows.map((l) => ({
            poItemId: l.poItemId || null,
            itemId: l.itemId,
            description: l.description,
            qty: l.qty,
            uom: l.uom || null,
          })),
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Receipt failed");
      reset(); setOpen(false); router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Receipt failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} data-track="grn:receive"><PackageCheck className="h-4 w-4 mr-1.5" /> Receive goods</Button>
      <Sheet open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <SheetHeader eyebrow="Engineering & Supply · Goods receipt" title="Receive goods" description="Record a goods receipt against a purchase order." onClose={() => { setOpen(false); reset(); }} />
        <form onSubmit={submit} className="contents">
          <SheetBody>
            {error && <div className="rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Against PO</label>
                <select value={poId} onChange={(e) => onPickPo(e.target.value)} className={inputClass}>
                  <option value="">— Select approved PO —</option>
                  {pos.map((p) => <option key={p.id} value={p.id}>{p.poNo} · {p.supplierName ?? "—"}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Warehouse *</label>
                <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className={inputClass}>
                  {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Supplier invoice no.</label>
              <input value={supplierInvoiceNo} onChange={(e) => setSupplierInvoiceNo(e.target.value)} placeholder="Optional" className={inputClass} />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-foreground">Received lines</label>
                {!poId && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setLines((p) => [...p, { poItemId: "", itemId: null, description: "", uom: "", qty: "1" }])}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add
                  </Button>
                )}
              </div>
              {lines.length === 0 ? (
                <p className="text-sm text-muted-foreground py-3">{poId ? "This PO has nothing left to receive." : "Pick a PO to load its lines, or add free-text lines."}</p>
              ) : (
                <div className="space-y-2">
                  {lines.map((l, i) => (
                    <div key={i} className="grid grid-cols-[1.6fr_90px_70px_auto] gap-2 items-center">
                      <input value={l.description} onChange={(e) => updateLine(i, { description: e.target.value })} placeholder="Description" className={inputClass} readOnly={!!l.poItemId} />
                      <input type="number" step="any" value={l.qty} onChange={(e) => updateLine(i, { qty: e.target.value })} placeholder="Qty" className={inputClass} />
                      <input value={l.uom} onChange={(e) => updateLine(i, { uom: e.target.value })} placeholder="UoM" className={inputClass} readOnly={!!l.poItemId} />
                      <button type="button" onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-rose-600 p-1.5" aria-label="Remove line">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </SheetBody>
          <SheetFooter>
            <span />
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Posting…" : "Post GRN"}</Button>
            </div>
          </SheetFooter>
        </form>
      </Sheet>
    </>
  );
}

