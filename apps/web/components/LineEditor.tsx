"use client";
import { useEffect, useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import type { EditLine } from "@nimasu/qk-sales";
import { ITEM_FIELDS } from "../../../src/modules/qk-enquiry/src/ui/inquiry-fields";
import { saveLines, enquiryLines } from "../lib/line-actions";

const LABELS = { description: "Description", qty: "Qty", uom: "Unit", rate: "Rate", discountPct: "Disc %", taxRate: "Tax %" } as const;
const BOX = "mt-1 h-9 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary read-only:bg-muted/50 read-only:text-muted-foreground";
const SEC_BTN = "inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-accent text-xs font-semibold text-foreground transition-colors disabled:opacity-50";
const ICON_BTN = "h-9 w-9 grid place-items-center rounded-lg border border-border bg-card hover:bg-accent text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50";

export function LineEditor({ kind, id, initial, enquiries = [] }: { kind: "enquiry" | "so" | "quote" | "invoice"; id: string; initial: EditLine[]; enquiries?: { id: string; label: string }[] }) {
  const [lines, setLines] = useState(initial);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [catalogItems, setCatalogItems] = useState<
    { id: string; code: string; name: string; uomCode: string; sellingPrice: string | null; standardCost: string | null; gstRate: string | null }[]
  >([]);
  const [uomOptions, setUomOptions] = useState<string[]>(["PCS", "NOS", "KG", "MTR", "SET", "LOT", "BOX"]);
  useEffect(() => {
    fetch("/api/qk/inventory/items")
      .then((r) => (r.ok ? r.json() : { items: [], uoms: [] }))
      .then((d: { items?: typeof catalogItems; uoms?: { code: string }[] }) => {
        if (Array.isArray(d.items)) setCatalogItems(d.items);
        if (Array.isArray(d.uoms) && d.uoms.length > 0) {
          setUomOptions(Array.from(new Set(d.uoms.map((u) => u.code.toUpperCase()))));
        }
      })
      .catch(() => {});
  }, []);
  const keys = (Object.keys(LABELS) as (keyof typeof LABELS)[]).filter((k) =>
    kind === "so" ||
    ((kind === "quote" || kind === "invoice") ? k !== "discountPct" : ["description", "qty", "uom"].includes(k))
  );
  const blank: EditLine = { description: "", qty: "1", uom: uomOptions[0] ?? "PCS", rate: "0", taxRate: "0", discountPct: "0" };
  const net = lines.reduce((s, l) => s + Number(l.qty) * Number(l.rate) * (1 - Number(l.discountPct) / 100) * (1 + Number(l.taxRate) / 100), 0);

  async function save(next = lines) {
    setBusy(true);
    const error = await saveLines(kind, id, next);
    setMsg(error ?? "Saved");
    if (!error) { setLines(next); setEditing(null); }
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <div className="space-y-3">
        {lines.map((l, i) => (
          <div key={i} className="rounded-xl border border-border bg-muted/20 p-3 space-y-3">
            <div className="flex flex-wrap items-end gap-2.5">
              {keys.map((k) => (
                <label key={k} className={k === "description" ? "flex-1 min-w-52 text-xs font-medium text-muted-foreground" : "w-24 text-xs font-medium text-muted-foreground"}>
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
                          uom: item.uomCode.toUpperCase() || x.uom,
                          rate: item.sellingPrice ?? item.standardCost ?? x.rate,
                          taxRate: item.gstRate ?? x.taxRate,
                        } : x)));
                      }}
                      className={BOX + " w-full mb-1.5 text-xs bg-muted/40"}
                    >
                      <option value="">Pick stock item…</option>
                      {catalogItems.map((c) => (
                        <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                      ))}
                    </select>
                  )}
                  {k === "uom" && editing === i ? (
                    <select className={"line-editing " + BOX + " w-full"} value={l.uom.toUpperCase()} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, uom: e.target.value } : x)))}>
                      {Array.from(new Set([...(l.uom ? [l.uom.toUpperCase()] : []), ...uomOptions])).map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  ) : (
                    <input readOnly={editing !== i} className={(editing === i ? "line-editing " : "") + BOX + " w-full"} value={l[k]} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />
                  )}
                </label>
              ))}
              <div className="flex items-center gap-1.5 pb-0.5">
                <button
                  type="button"
                  title={editing === i ? "Save line" : "Edit line"}
                  className={editing === i ? "h-9 w-9 grid place-items-center rounded-lg border border-primary/40 bg-primary/15 text-primary transition-colors" : ICON_BTN}
                  disabled={busy}
                  onClick={() => (editing === i ? save() : setEditing(i))}
                >
                  {editing === i ? <Check size={15} /> : <Pencil size={15} />}
                </button>
                <button
                  type="button"
                  title="Delete line"
                  className={ICON_BTN + " hover:text-rose-500"}
                  disabled={busy}
                  onClick={() => confirm("Delete this line?") && save(lines.filter((_, j) => j !== i))}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
            {kind === "enquiry" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-border/60">
                {ITEM_FIELDS.map(([key, label]) => (
                  <label key={key} className="text-xs font-medium text-muted-foreground">{label}
                    <input readOnly={editing !== i} className={(editing === i ? "line-editing " : "") + BOX + " w-full"} value={l.meta?.[key] ?? ""} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, meta: { ...x.meta, [key]: e.target.value } } : x)))} />
                  </label>
                ))}
              </div>
            )}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button type="button" className={SEC_BTN} onClick={() => { setLines([...lines, blank]); setEditing(lines.length); }}>
            <Plus size={14} /> Add line
          </button>
          {kind === "so" && (
            <select className={BOX + " mt-0 max-w-xs text-xs"} value="" onChange={async (e) => { const more = await enquiryLines(e.target.value); setLines((cur) => [...cur, ...more]); }}>
              <option value="">Add lines from enquiry…</option>
              {enquiries.map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
            </select>
          )}
          <button type="button" className="qk-btn-primary inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold disabled:opacity-60" disabled={busy} onClick={() => save()}>
            {busy ? "Saving…" : "Save"}
          </button>
          {kind !== "enquiry" && <span className="ml-auto text-sm font-semibold tabular-nums">Total (incl. tax): ₹{net.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>}
          {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
        </div>
      </div>
    </div>
  );
}
