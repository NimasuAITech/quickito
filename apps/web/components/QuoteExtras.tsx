"use client";
import { useState } from "react";
import { saveTerms, syncAllOrders } from "../lib/line-actions";

export function TermsEditor({ id, initial }: { id: string; initial: string }) {
  const [terms, setTerms] = useState(initial);
  return (
    <div className="mt-4 print:hidden">
      <label className="text-sm font-medium">Terms &amp; conditions
        <textarea rows={6} value={terms} onChange={(e) => setTerms(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background p-2 text-sm font-normal" />
      </label>
      <button className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground" onClick={() => saveTerms(id, terms)}>Save terms</button>
    </div>
  );
}

export function SyncButton() {
  return <button className="mb-4 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground" onClick={() => syncAllOrders()}>Sync from sales orders</button>;
}
