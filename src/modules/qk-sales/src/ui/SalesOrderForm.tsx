"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import { Sheet, SheetHeader, SheetBody, SheetFooter } from "@nimasu/qk-shared/ui-kit";
import { Plus, Trash2 } from "lucide-react";
import type { PartyOption, ItemOption } from "../index";

const inputClass =
  "w-full border border-border bg-card text-foreground rounded-lg px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary";

interface LineDraft { itemId: string; description: string; qty: string; rate: string; taxRate: string; hsn: string; uom: string; }

function emptyLine(): LineDraft {
  return { itemId: "", description: "", qty: "1", rate: "0", taxRate: "18", hsn: "", uom: "" };
}

export function SalesOrderForm({ customers, items }: { customers: PartyOption[]; items: ItemOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [partyId, setPartyId] = useState("");
  const [expectedDispatchAt, setExpectedDispatchAt] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);

  function reset() { setPartyId(""); setExpectedDispatchAt(""); setLines([emptyLine()]); setError(null); }
  function updateLine(i: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }
  function onPickItem(i: number, itemId: string) {
    const it = items.find((x) => x.id === itemId);
    updateLine(i, {
      itemId,
      description: it ? it.name : lines[i]?.description ?? "",
      rate: it?.sellingPrice ?? lines[i]?.rate ?? "0",
      taxRate: it?.gstRate ?? lines[i]?.taxRate ?? "18",
      hsn: it?.hsn ?? lines[i]?.hsn ?? "",
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const items2 = lines.filter((l) => l.description.trim());
    if (items2.length === 0) { setError("Add at least one line item"); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/qk/sales-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyId: partyId || null,
          expectedDispatchAt: expectedDispatchAt || null,
          items: items2.map((l) => ({
            itemId: l.itemId || null,
            description: l.description,
            hsn: l.hsn || null,
            qty: l.qty,
            uom: l.uom || null,
            rate: l.rate,
            taxRate: l.taxRate,
          })),
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Create failed");
      const { data } = await res.json();
      reset(); setOpen(false);
      if (data?.id) router.push(`/dashboard/sales-orders/${data.id}`);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold" onClick={() => setOpen(true)} data-track="sales-order:new"><Plus className="h-3.5 w-3.5 mr-1.5" /> SO</Button>
      <Sheet open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <SheetHeader eyebrow="Commercial · Sales order" title="New sales order" description="Create a direct order or convert from a quotation." onClose={() => { setOpen(false); reset(); }} />
        <form onSubmit={submit} className="contents">
          <SheetBody>
            {error && <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Customer</label>
                <select value={partyId} onChange={(e) => setPartyId(e.target.value)} className={inputClass}>
                  <option value="">— Select customer —</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Expected dispatch</label>
                <input type="date" value={expectedDispatchAt} onChange={(e) => setExpectedDispatchAt(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold text-foreground">Line items *</label>
                <Button type="button" variant="outline" size="sm" onClick={() => setLines((p) => [...p, emptyLine()])}><Plus className="h-3.5 w-3.5 mr-1" /> Add</Button>
              </div>
              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-[1.4fr_70px_80px_70px_auto] gap-2 items-center">
                    <div className="flex flex-col gap-1">
                      <select value={l.itemId} onChange={(e) => onPickItem(i, e.target.value)} className={inputClass}>
                        <option value="">— Item / free text —</option>
                        {items.map((it) => <option key={it.id} value={it.id}>{it.code} · {it.name}</option>)}
                      </select>
                      <input value={l.description} onChange={(e) => updateLine(i, { description: e.target.value })} placeholder="Description" className={inputClass} />
                    </div>
                    <input type="number" step="any" value={l.qty} onChange={(e) => updateLine(i, { qty: e.target.value })} placeholder="Qty" className={inputClass} />
                    <input type="number" step="any" value={l.rate} onChange={(e) => updateLine(i, { rate: e.target.value })} placeholder="Rate" className={inputClass} />
                    <input type="number" step="any" value={l.taxRate} onChange={(e) => updateLine(i, { taxRate: e.target.value })} placeholder="Tax%" className={inputClass} />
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
              <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Create SO"}</Button>
            </div>
          </SheetFooter>
        </form>
      </Sheet>
    </>
  );
}

