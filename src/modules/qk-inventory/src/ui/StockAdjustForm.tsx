"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@nimasu/ui";
import { SlidersHorizontal } from "lucide-react";
import type { WarehouseOption, ItemOption, ReasonOption } from "../index";

const inputClass =
  "w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function StockAdjustForm({
  warehouses,
  items,
  reasons,
}: {
  warehouses: WarehouseOption[];
  items: ItemOption[];
  reasons: ReasonOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [itemId, setItemId] = useState("");
  const [warehouseId, setWarehouseId] = useState(warehouses.find((w) => w.isDefault)?.id ?? "");
  const [reasonId, setReasonId] = useState("");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");

  const adjustReasons = reasons.filter((r) => r.movementType === "adjust");

  function reset() {
    setItemId(""); setReasonId(""); setQty(""); setNote(""); setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!itemId || !warehouseId) { setError("Item and warehouse are required"); return; }
    if (!qty || Number(qty) === 0) { setError("Quantity delta must be non-zero (use - to decrease)"); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/qk/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, warehouseId, quantityChange: qty, reasonId: reasonId || null, note: note || null }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Adjustment failed");
      reset(); setOpen(false); router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Adjustment failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" data-track="inventory:adjust"><SlidersHorizontal className="h-4 w-4 mr-1.5" /> Adjust</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Stock Adjustment</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Item *</label>
            <select value={itemId} onChange={(e) => setItemId(e.target.value)} className={inputClass}>
              <option value="">— Select item —</option>
              {items.map((it) => <option key={it.id} value={it.id}>{it.code} · {it.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Warehouse *</label>
              <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className={inputClass}>
                <option value="">— Select —</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Quantity delta *</label>
              <input type="number" step="any" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g. -5 or 10" className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Reason</label>
            <select value={reasonId} onChange={(e) => setReasonId(e.target.value)} className={inputClass}>
              <option value="">— None —</option>
              {adjustReasons.map((r) => <option key={r.id} value={r.id}>{r.code}{r.description ? ` · ${r.description}` : ""}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Note</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Apply Adjustment"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

