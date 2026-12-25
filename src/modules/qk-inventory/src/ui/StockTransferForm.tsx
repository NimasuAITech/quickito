"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@nimasu/ui";
import { ArrowLeftRight } from "lucide-react";
import type { WarehouseOption, ItemOption, ReasonOption } from "../index";

const inputClass =
  "w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function StockTransferForm({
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
  const [fromWarehouseId, setFromWarehouseId] = useState("");
  const [toWarehouseId, setToWarehouseId] = useState("");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");

  const transferReasons = reasons.filter((r) => r.movementType === "transfer");

  function reset() {
    setItemId(""); setFromWarehouseId(""); setToWarehouseId(""); setQty(""); setNote(""); setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!itemId || !fromWarehouseId || !toWarehouseId) { setError("Item and both warehouses are required"); return; }
    if (fromWarehouseId === toWarehouseId) { setError("Source and destination must differ"); return; }
    if (!qty || Number(qty) <= 0) { setError("Quantity must be positive"); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/qk/inventory/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, fromWarehouseId, toWarehouseId, qty, reasonId: (transferReasons[0]?.id) ?? null, note: note || null }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Transfer failed");
      reset(); setOpen(false); router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transfer failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" data-track="inventory:transfer"><ArrowLeftRight className="h-4 w-4 mr-1.5" /> Transfer</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Stock Transfer</DialogTitle></DialogHeader>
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
              <label className="block text-sm font-medium text-foreground mb-1">From *</label>
              <select value={fromWarehouseId} onChange={(e) => setFromWarehouseId(e.target.value)} className={inputClass}>
                <option value="">— Source —</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">To *</label>
              <select value={toWarehouseId} onChange={(e) => setToWarehouseId(e.target.value)} className={inputClass}>
                <option value="">— Destination —</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Quantity *</label>
            <input type="number" step="any" min="0" value={qty} onChange={(e) => setQty(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Note</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? "Transferring…" : "Transfer Stock"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

