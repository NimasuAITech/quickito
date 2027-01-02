"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SectionCard, Button } from "@nimasu/ui";
import { ArrowLeft, Plus, Trash2, FileText } from "lucide-react";

export interface PartyOption {
  id: string;
  name: string;
}

interface Line {
  description: string;
  hsn: string;
  qty: string;
  uom: string;
  rate: string;
  taxRate: string;
}

const inputClass =
  "w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

const EMPTY_LINE: Line = { description: "", hsn: "", qty: "1", uom: "", rate: "0", taxRate: "18" };

function computeTotals(lines: Line[]) {
  let subtotal = 0;
  let taxTotal = 0;
  for (const l of lines) {
    const base = (Number(l.qty) || 0) * (Number(l.rate) || 0);
    subtotal += base;
    taxTotal += base * ((Number(l.taxRate) || 0) / 100);
  }
  const r = (n: number) => Math.round(n * 100) / 100;
  return { subtotal: r(subtotal), taxTotal: r(taxTotal), grandTotal: r(subtotal + taxTotal) };
}

export function QuotationForm({
  parties,
  enquiryId,
  initialPartyId,
  initialLines,
}: {
  parties: PartyOption[];
  enquiryId?: string | null;
  initialPartyId?: string | null;
  initialLines?: { description: string; qty?: string; uom?: string | null }[] | undefined;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [partyId, setPartyId] = useState(initialPartyId ?? "");
  const [validTill, setValidTill] = useState("");
  const [terms, setTerms] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>(
    initialLines && initialLines.length > 0
      ? initialLines.map((it) => ({ ...EMPTY_LINE, description: it.description, qty: it.qty ?? "1", uom: it.uom ?? "" }))
      : [{ ...EMPTY_LINE }]
  );

  function updateLine(i: number, key: keyof Line, value: string) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, [key]: value } : l)));
  }

  const totals = computeTotals(lines);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const valid = lines.filter((l) => l.description.trim());
    if (valid.length === 0) {
      setError("Add at least one line item");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/qk/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryId: enquiryId || null,
          partyId: partyId || null,
          validTill: validTill || null,
          terms: terms || null,
          notes: notes || null,
          items: valid.map((l) => ({
            description: l.description,
            hsn: l.hsn || null,
            qty: l.qty || "1",
            uom: l.uom || null,
            rate: l.rate || "0",
            taxRate: l.taxRate || "0",
          })),
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed to create quotation");
      const { data } = await res.json();
      router.push(`/dashboard/quotations/${data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create quotation");
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <Link href={enquiryId ? `/dashboard/enquiries/${enquiryId}` : "/dashboard/quotations"} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </Link>
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary mb-1">
          <FileText className="h-3.5 w-3.5" /> Commercial
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">New quotation</h1>
        {enquiryId && <p className="text-muted-foreground mt-1 text-sm">Converting from inquiry</p>}
      </div>

      {error && <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}

      <form onSubmit={submit} className="space-y-4">
        <SectionCard title="Header">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Customer</label>
              <select value={partyId} onChange={(e) => setPartyId(e.target.value)} className={inputClass}>
                <option value="">— Select customer —</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Valid till</label>
              <input type="date" value={validTill} onChange={(e) => setValidTill(e.target.value)} className={inputClass} />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Line Items">
          <div className="space-y-2">
            <div className="hidden sm:grid grid-cols-12 gap-2 text-xs uppercase tracking-wide text-muted-foreground px-1">
              <span className="col-span-4">Description</span>
              <span className="col-span-1">HSN</span>
              <span className="col-span-1 text-right">Qty</span>
              <span className="col-span-1">UoM</span>
              <span className="col-span-2 text-right">Rate</span>
              <span className="col-span-1 text-right">Tax %</span>
              <span className="col-span-2 text-right">Amount</span>
            </div>
            {lines.map((l, i) => {
              const amount = (Number(l.qty) || 0) * (Number(l.rate) || 0);
              return (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <input value={l.description} onChange={(e) => updateLine(i, "description", e.target.value)} placeholder="Description" className={`${inputClass} col-span-12 sm:col-span-4`} />
                  <input value={l.hsn} onChange={(e) => updateLine(i, "hsn", e.target.value)} placeholder="HSN" className={`${inputClass} col-span-3 sm:col-span-1`} />
                  <input type="number" value={l.qty} onChange={(e) => updateLine(i, "qty", e.target.value)} className={`${inputClass} col-span-3 sm:col-span-1 text-right`} />
                  <select value={l.uom.toUpperCase()} onChange={(e) => updateLine(i, "uom", e.target.value)} className={`${inputClass} col-span-3 sm:col-span-1`}>
                    {Array.from(new Set([...(l.uom ? [l.uom.toUpperCase()] : []), "PCS", "NOS", "KG", "MTR", "SET", "LOT", "BOX"])).map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                  <input type="number" value={l.rate} onChange={(e) => updateLine(i, "rate", e.target.value)} className={`${inputClass} col-span-3 sm:col-span-2 text-right`} />
                  <input type="number" value={l.taxRate} onChange={(e) => updateLine(i, "taxRate", e.target.value)} className={`${inputClass} col-span-2 sm:col-span-1 text-right`} />
                  <div className="col-span-8 sm:col-span-2 text-right text-sm tabular-nums pr-1">₹{amount.toLocaleString("en-IN")}</div>
                  <button type="button" onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))} className="col-span-2 sm:col-span-12 sm:hidden text-muted-foreground hover:text-rose-600 justify-self-end">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <Button type="button" variant="outline" size="sm" onClick={() => setLines((p) => [...p, { ...EMPTY_LINE }])}>
              <Plus className="h-3.5 w-3.5 mr-1" /> Add line
            </Button>
            <div className="text-sm space-y-1 text-right">
              <div className="text-muted-foreground">Subtotal: <span className="tabular-nums text-foreground">₹{totals.subtotal.toLocaleString("en-IN")}</span></div>
              <div className="text-muted-foreground">Tax: <span className="tabular-nums text-foreground">₹{totals.taxTotal.toLocaleString("en-IN")}</span></div>
              <div className="font-semibold">Total: <span className="tabular-nums">₹{totals.grandTotal.toLocaleString("en-IN")}</span></div>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Terms & Notes">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Terms &amp; conditions</label>
              <textarea value={terms} onChange={(e) => setTerms(e.target.value)} rows={3} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Notes</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={inputClass} />
            </div>
          </div>
        </SectionCard>

        <div className="flex justify-end gap-2">
          <Link href={enquiryId ? `/dashboard/enquiries/${enquiryId}` : "/dashboard/quotations"}>
            <Button type="button" variant="ghost">Cancel</Button>
          </Link>
          <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create Quotation"}</Button>
        </div>
      </form>
    </div>
  );
}

