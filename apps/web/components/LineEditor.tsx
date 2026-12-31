"use client";
import { useEffect, useState } from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import type { EditLine } from "@nimasu/qk-sales";
import { ITEM_FIELDS } from "../../../src/modules/qk-enquiry/src/ui/inquiry-fields";
import { saveLines, enquiryLines } from "../lib/line-actions";

const LABELS = { description: "Description", qty: "Qty", uom: "Unit", rate: "Rate", discountPct: "Disc %", taxRate: "Tax %" } as const;
const BOX = "rounded border border-border bg-background px-2 py-1 text-sm";

export function LineEditor({ kind, id, initial, enquiries = [] }: { kind: "enquiry" | "so" | "quote" | "invoice"; id: string; initial: EditLine[]; enquiries?: { id: string; label: string }[] }) {
  const [lines, setLines] = useState(initial);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [catalogItems, setCatalogItems] = useState<
    { id: string; code: string; name: string; uomCode: string; sellingPrice: string | null; standardCost: string | null; gstRate: string | null }[]
  >([]);
  useEffect(() => {
    fetch("/api/qk/inventory/items")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items?: typeof catalogItems }) => {
        if (Array.isArray(d.items)) setCatalogItems(d.items);
      })
      .catch(() => {});
  }, []);
  const keys = (Object.keys(LABELS) as (keyof typeof LABELS)[]).filter((k) =>
    kind === "so" ||
    ((kind === "quote" || kind === "invoice") ? k !== "discountPct" : ["description", "qty", "uom"].includes(k))
  );
  const blank: EditLine = { description: "", qty: "1", uom: "", rate: "0", taxRate: "0", discountPct: "0" };
  const net = lines.reduce((s, l) => s + Number(l.qty) * Number(l.rate) * (1 - Number(l.discountPct) / 100) * (1 + Number(l.taxRate) / 100), 0);

  async function save(next = lines) {
    setBusy(true);
    const error = await saveLines(kind, id, next);
    setMsg(error ?? "Saved");
    if (!error) { setLines(next); setEditing(null); }
    setBusy(false);
  }

  return (
    <div>
      <div className="space-y-2 overflow-x-auto">
        {lines.map((l, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2">
            {keys.map((k) => (
              <label key={k} className={k === "description" ? "flex-1 min-w-40 text-xs" : "w-20 text-xs"}>
                {LABELS[k]}
                {k === "description" && editing === i && catalogItems.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      const item = catalogItems.find((c) => c.id === e.target.value);
                      if (!item) return;
                      setLines(lines.map((x, j) => (j === i ? {
                        ...x,
                        description: `${item.name} (${item.code})`,
                        uom: item.uomCode.toLowerCase() || x.uom,
                        rate: item.sellingPrice ?? item.standardCost ?? x.rate,
                        taxRate: item.gstRate ?? x.taxRate,
                      } : x)));
                    }}
                    className={BOX + " w-full mb-1 text-xs bg-muted/40"}
                  >
                    <option value="">Pick stock item…</option>
                    {catalogItems.map((c) => (
                      <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                    ))}
                  </select>
                )}
                <input readOnly={editing !== i} className={(editing === i ? "line-editing " : "") + BOX + " w-full"} value={l[k]} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />
              </label>
            ))}
            <button type="button" title={editing === i ? "Save line" : "Edit line"} className={BOX} disabled={busy} onClick={() => (editing === i ? save() : setEditing(i))}>{editing === i ? <Check size={16} /> : <Pencil size={16} />}</button>
            <button type="button" title="Delete line" className={BOX} disabled={busy} onClick={() => confirm("Delete this line?") && save(lines.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
            {kind === "enquiry" && ITEM_FIELDS.map(([key, label]) => (
              <label key={key} className="w-40 text-xs">{label}
                <input readOnly={editing !== i} className={(editing === i ? "line-editing " : "") + BOX + " w-full"} value={l.meta?.[key] ?? ""} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, meta: { ...x.meta, [key]: e.target.value } } : x)))} />
              </label>
            ))}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button type="button" className={BOX} onClick={() => { setLines([...lines, blank]); setEditing(lines.length); }}>Add line</button>
          {kind === "so" && (
            <select className={BOX} value="" onChange={async (e) => { const more = await enquiryLines(e.target.value); setLines((cur) => [...cur, ...more]); }}>
              <option value="">Add lines from enquiry…</option>
              {enquiries.map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
            </select>
          )}
          <button type="button" className={BOX} disabled={busy} onClick={() => save()}>{busy ? "Saving…" : "Save"}</button>
          {kind !== "enquiry" && <span className="ml-auto text-sm font-semibold">Total (incl. tax): ₹{net.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>}
          <span className="text-sm text-muted-foreground">{msg}</span>
        </div>
      </div>
    </div>
  );
}
