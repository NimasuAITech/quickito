"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import { Sheet, SheetHeader, SheetBody, SheetFooter } from "@nimasu/qk-shared/ui-kit";
import { Plus, Trash2 } from "lucide-react";
import type { ItemOption } from "../index";

const inputClass =
  "w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

interface LineDraft { itemId: string; description: string; qty: string; uom: string; }
function emptyLine(): LineDraft { return { itemId: "", description: "", qty: "1", uom: "" }; }

export function PurchaseRequestForm({ items }: { items: ItemOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [neededBy, setNeededBy] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);

  function reset() { setNeededBy(""); setNotes(""); setLines([emptyLine()]); setError(null); }
  function updateLine(i: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }
  function onPickItem(i: number, itemId: string) {
    const it = items.find((x) => x.id === itemId);
    updateLine(i, { itemId, description: it ? it.name : lines[i]?.description ?? "", uom: it?.uom ?? lines[i]?.uom ?? "" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const rows = lines.filter((l) => l.description.trim());
    if (rows.length === 0) { setError("Add at least one line item"); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/qk/purchase/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          neededBy: neededBy || null,
          notes: notes || null,
          items: rows.map((l) => ({ itemId: l.itemId || null, description: l.description, qty: l.qty, uom: l.uom || null })),
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Create failed");
      reset(); setOpen(false); router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} data-track="purchase-request:new"><Plus className="h-4 w-4 mr-1.5" /> New PR</Button>
      <Sheet open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <SheetHeader eyebrow="Engineering & Supply · Purchase request" title="New purchase request" description="Raise an indent for materials or services." onClose={() => { setOpen(false); reset(); }} />
        <form onSubmit={submit} className="contents">
          <SheetBody>
            {error && <div className="rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Needed by</label>
                <input type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Notes</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" className={inputClass} />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-foreground">Line items *</label>
                <Button type="button" variant="outline" size="sm" onClick={() => setLines((p) => [...p, emptyLine()])}><Plus className="h-3.5 w-3.5 mr-1" /> Add</Button>
              </div>
              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-[1.6fr_80px_80px_auto] gap-2 items-center">
                    <div className="flex flex-col gap-1">
                      <select value={l.itemId} onChange={(e) => onPickItem(i, e.target.value)} className={inputClass}>
                        <option value="">— Item / free text —</option>
                        {items.map((it) => <option key={it.id} value={it.id}>{it.code} · {it.name}</option>)}
                      </select>
                      <input value={l.description} onChange={(e) => updateLine(i, { description: e.target.value })} placeholder="Description" className={inputClass} />
                    </div>
                    <input type="number" step="any" value={l.qty} onChange={(e) => updateLine(i, { qty: e.target.value })} placeholder="Qty" className={inputClass} />
                    <input value={l.uom} onChange={(e) => updateLine(i, { uom: e.target.value })} placeholder="UoM" className={inputClass} />
                    <button type="button" onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-rose-600 p-1.5" aria-label="Remove line">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </SheetBody>
          <SheetFooter>
            <span />
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Create PR"}</Button>
            </div>
          </SheetFooter>
        </form>
      </Sheet>
    </>
  );
}

