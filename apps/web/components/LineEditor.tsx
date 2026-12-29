"use client";
import { useState } from "react";
import type { EditLine } from "@nimasu/qk-sales";
import { saveLines, enquiryLines } from "../lib/line-actions";

const LABELS = { description: "Description", qty: "Qty", uom: "Unit", rate: "Rate", discountPct: "Disc %", taxRate: "Tax %" } as const;
const BOX = "rounded border border-border bg-background px-2 py-1 text-sm";

export function LineEditor({ kind, id, initial, enquiries = [] }: { kind: "enquiry" | "so"; id: string; initial: EditLine[]; enquiries?: { id: string; label: string }[] }) {
  const [lines, setLines] = useState(initial);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const keys = (Object.keys(LABELS) as (keyof typeof LABELS)[]).filter((k) => kind === "so" || ["description", "qty", "uom"].includes(k));
  const blank: EditLine = { description: "", qty: "1", uom: "", rate: "0", taxRate: "0", discountPct: "0" };
  const net = lines.reduce((s, l) => s + Number(l.qty) * Number(l.rate) * (1 - Number(l.discountPct) / 100) * (1 + Number(l.taxRate) / 100), 0);

  async function save() {
    setBusy(true);
    setMsg((await saveLines(kind, id, lines)) ?? "Saved");
    setBusy(false);
  }

  return (
    <details className="mt-6 max-w-5xl rounded-lg border border-border p-4">
      <summary className="cursor-pointer font-medium">Edit line items</summary>
      <div className="mt-3 space-y-2 overflow-x-auto">
        {lines.map((l, i) => (
          <div key={i} className="flex items-end gap-2">
            {keys.map((k) => (
              <label key={k} className={k === "description" ? "flex-1 min-w-40 text-xs" : "w-20 text-xs"}>
                {LABELS[k]}
                <input className={BOX + " w-full"} value={l[k]} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />
              </label>
            ))}
            <button type="button" className={BOX} onClick={() => setLines(lines.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button type="button" className={BOX} onClick={() => setLines([...lines, blank])}>Add line</button>
          {kind === "so" && (
            <select className={BOX} value="" onChange={async (e) => { const more = await enquiryLines(e.target.value); setLines((cur) => [...cur, ...more]); }}>
              <option value="">Add lines from enquiry…</option>
              {enquiries.map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
            </select>
          )}
          <button type="button" className={BOX} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
          {kind === "so" && <span className="text-sm">Total: ₹{net.toFixed(2)}</span>}
          <span className="text-sm text-muted-foreground">{msg}</span>
        </div>
      </div>
    </details>
  );
}
