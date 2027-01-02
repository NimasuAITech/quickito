"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@nimasu/ui";
import { CtaButton } from "@nimasu/qk-shared/ui-kit";
import { PackageCheck } from "lucide-react";

const inputClass =
  "w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

interface LineOption { id: string; description: string; qty: string; fulfilledQty: string; }

export function FulfillmentForm({ soId, lines }: { soId: string; lines: LineOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [soItemId, setSoItemId] = useState("");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");

  const remainingFor = (id: string) => {
    const l = lines.find((x) => x.id === id);
    if (!l) return 0;
    return Number(l.qty) - Number(l.fulfilledQty);
  };

  function reset() { setSoItemId(""); setQty(""); setNote(""); setError(null); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!soItemId) { setError("Select a line item"); return; }
    if (!qty || Number(qty) <= 0) { setError("Quantity must be positive"); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/qk/sales-orders/${soId}/fulfillments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ soItemId, qty, note: note || null }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed");
      reset(); setOpen(false); router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const openLines = lines.filter((l) => Number(l.qty) - Number(l.fulfilledQty) > 0);

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <CtaButton variant="secondary" data-track="sales-order:record-fulfillment"><PackageCheck className="h-3.5 w-3.5" /> Record Fulfillment</CtaButton>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Record Fulfillment</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}
          {openLines.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">All line items are fully fulfilled.</p>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Line item *</label>
                <select value={soItemId} onChange={(e) => { setSoItemId(e.target.value); setQty(String(remainingFor(e.target.value))); }} className={inputClass}>
                  <option value="">— Select —</option>
                  {openLines.map((l) => (
                    <option key={l.id} value={l.id}>{l.description} (rem {Number(l.qty) - Number(l.fulfilledQty)} of {Number(l.qty)})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Qty *</label>
                  <input type="number" step="any" value={qty} onChange={(e) => setQty(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Note</label>
                  <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
                </div>
              </div>
            </>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
            <Button type="submit" disabled={busy || openLines.length === 0}>{busy ? "Saving…" : "Record"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

