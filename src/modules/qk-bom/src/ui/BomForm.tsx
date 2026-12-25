"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import { Sheet, SheetHeader, SheetBody, SheetFooter } from "@nimasu/qk-shared/ui-kit";
import { Plus, Trash2 } from "lucide-react";
import type { ItemOption, ProcessOption } from "../index";

const inputClass =
  "w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

interface LineDraft { itemId: string; qty: string; scrapPct: string; }

export function BomForm({
  items,
  processes,
}: {
  items: ItemOption[];
  processes: ProcessOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [itemId, setItemId] = useState("");
  const [processId, setProcessId] = useState("");
  const [outputQty, setOutputQty] = useState("1");
  const [uom, setUom] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([{ itemId: "", qty: "1", scrapPct: "0" }]);

  function reset() {
    setItemId(""); setProcessId(""); setOutputQty("1"); setUom("");
    setLines([{ itemId: "", qty: "1", scrapPct: "0" }]); setError(null);
  }

  function updateLine(i: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }
  function addLine() { setLines((prev) => [...prev, { itemId: "", qty: "1", scrapPct: "0" }]); }
  function removeLine(i: number) { setLines((prev) => prev.filter((_, idx) => idx !== i)); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!itemId) { setError("Select the finished good this BoM produces"); return; }
    const components = lines.filter((l) => l.itemId);
    if (components.length === 0) { setError("Add at least one component"); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/qk/bom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          processId: processId || null,
          outputQty,
          uom: uom || null,
          components: components.map((l) => ({ itemId: l.itemId, qty: l.qty, scrapPct: l.scrapPct })),
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Create failed");
      const { data } = await res.json();
      reset(); setOpen(false);
      if (data?.id) router.push(`/dashboard/bom/${data.id}`);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} data-track="bom:new"><Plus className="h-4 w-4 mr-1.5" /> New BoM</Button>
      <Sheet open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <SheetHeader eyebrow="Engineering & Supply · BoM" title="New bill of materials" description="Define components and routing for a finished good." onClose={() => { setOpen(false); reset(); }} />
        <form onSubmit={submit} className="contents">
          <SheetBody>
            {error && <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Finished good *</label>
                <select value={itemId} onChange={(e) => setItemId(e.target.value)} className={inputClass}>
                  <option value="">— Select item —</option>
                  {items.map((it) => <option key={it.id} value={it.id}>{it.code} · {it.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Process</label>
                <select value={processId} onChange={(e) => setProcessId(e.target.value)} className={inputClass}>
                  <option value="">— None —</option>
                  {processes.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Output qty</label>
                <input type="number" step="any" value={outputQty} onChange={(e) => setOutputQty(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">UoM</label>
                <input value={uom} onChange={(e) => setUom(e.target.value)} placeholder="e.g. NOS" className={inputClass} />
              </div>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold text-foreground">Components *</label>
                <Button type="button" variant="outline" size="sm" onClick={addLine}><Plus className="h-3.5 w-3.5 mr-1" /> Add</Button>
              </div>
              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-[1fr_90px_90px_auto] gap-2 items-center">
                    <select value={l.itemId} onChange={(e) => updateLine(i, { itemId: e.target.value })} className={inputClass}>
                      <option value="">— Component —</option>
                      {items.map((it) => <option key={it.id} value={it.id}>{it.code} · {it.name}</option>)}
                    </select>
                    <input type="number" step="any" value={l.qty} onChange={(e) => updateLine(i, { qty: e.target.value })} placeholder="Qty" className={inputClass} />
                    <input type="number" step="any" value={l.scrapPct} onChange={(e) => updateLine(i, { scrapPct: e.target.value })} placeholder="Scrap %" className={inputClass} />
                    <button type="button" onClick={() => removeLine(i)} className="text-muted-foreground hover:text-rose-600 p-1.5" aria-label="Remove line">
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
              <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Create BoM"}</Button>
            </div>
          </SheetFooter>
        </form>
      </Sheet>
    </>
  );
}

