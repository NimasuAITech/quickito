"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@nimasu/ui";
import { FileInput } from "lucide-react";
import type { AcceptedQuotationOption } from "../index";

const inputClass =
  "w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function ConvertFromQuotationDialog({ quotations }: { quotations: AcceptedQuotationOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quotationId, setQuotationId] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!quotationId) { setError("Select a quotation"); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/qk/sales-orders/from-quotation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quotationId }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Convert failed");
      const { data } = await res.json();
      setQuotationId(""); setOpen(false);
      if (data?.id) router.push(`/dashboard/sales-orders/${data.id}`);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Convert failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setQuotationId(""); setError(null); } }}>
      <DialogTrigger asChild>
        <Button variant="outline" data-track="sales-order:from-quotation"><FileInput className="h-4 w-4 mr-1.5" /> From Quotation</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Convert Quotation to Sales Order</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}
          {quotations.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No convertible quotations. Mark a quotation sent or accepted first.</p>
          ) : (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Quotation *</label>
              <select value={quotationId} onChange={(e) => setQuotationId(e.target.value)} className={inputClass}>
                <option value="">— Select quotation —</option>
                {quotations.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.quotationNo}{q.version > 1 ? ` v${q.version}` : ""} · {q.partyName ?? "—"} · ₹{Number(q.grandTotal).toLocaleString("en-IN")}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy || quotations.length === 0}>{busy ? "Converting…" : "Convert"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

