"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { Sheet, SheetHeader, SheetBody, SheetFooter, Stepper } from "@nimasu/qk-shared/ui-kit";
import { GST_STATES } from "../lib/gst-states";
import { createDoc, newCustomer, sourceDetails, billableLines, createTaxInvoice } from "../lib/doc-actions";

type Option = { id: string; label: string };
type CatalogItem = {
  id: string;
  code: string;
  name: string;
  uomCode: string;
  sellingPrice: string | null;
  standardCost: string | null;
  gstRate: string | null;
};
const BOX = "mt-1.5 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground";
const BTN = "inline-flex items-center gap-1.5 rounded-lg border border-border bg-card hover:bg-accent px-3.5 h-9 text-xs font-semibold text-foreground transition-colors";
const money = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const BLANK = { description: "", qty: "1", uom: "pcs", rate: "0", taxRate: "18" };

export function DocWizard({ kind, parties, sources, initial }: { kind: "quote" | "so" | "inv"; parties: Option[]; sources: Option[]; initial: Record<string, string> }) {
  const quote = kind === "quote";
  const inv = kind === "inv";
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [h, setH] = useState(initial);
  const [lines, setLines] = useState<(typeof BLANK & { soItemId?: string })[]>([BLANK]);
  const [discount, setDiscount] = useState("0");
  const [msg, setMsg] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [added, setAdded] = useState<Option[]>([]);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [uomOptions, setUomOptions] = useState<string[]>(["PCS", "NOS", "KG", "MTR", "SET", "LOT", "BOX"]);
  const loadSource = async (id: string) => {
    if (!id) return;
    if (kind === "inv") {
      const r = await billableLines(id);
      set("partyId", r.partyId);
      setLines(r.lines);
      setMsg(r.lines.length ? "" : "Nothing left to invoice on this order. Check for an existing draft invoice.");
      return;
    }
    const found = await sourceDetails(kind, id);
    setH((p) => ({
      ...p,
      sourceId: id,
      ...(found.partyId ? { partyId: found.partyId } : {}),
      ...(found.owner ? { owner: found.owner } : {}),
      ...(found.notes ? { notes: found.notes } : {}),
      ...(found.terms ? { terms: found.terms } : {}),
      ...(found.due ? { due: found.due } : {}),
    }));
    if (found.discountPct) setDiscount(found.discountPct);
    if (found.lines.length) setLines(found.lines);
  };
  useEffect(() => {
    fetch("/api/qk/inventory/items")
      .then((r) => (r.ok ? r.json() : { items: [], uoms: [] }))
      .then((d: { items?: CatalogItem[]; uoms?: { code: string }[] }) => {
        if (Array.isArray(d.items)) setCatalogItems(d.items);
        if (Array.isArray(d.uoms) && d.uoms.length > 0) {
          setUomOptions(Array.from(new Set(d.uoms.map((u) => u.code.toUpperCase()))));
        }
      })
      .catch(() => {});
    if (initial["sourceId"]) {
      void loadSource(initial["sourceId"]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const set = (k: string, v: string) => setH((p) => ({ ...p, [k]: v }));
  const subtotal = lines.reduce((s, l) => s + Number(l.qty) * Number(l.rate), 0);
  const off = (subtotal * Number(discount)) / 100;
  const tax = lines.reduce((s, l) => s + (Number(l.qty) * Number(l.rate) * (1 - Number(discount) / 100) * Number(l.taxRate)) / 100, 0);
  const title = quote ? "quotation" : inv ? "tax invoice" : "sales order";
  const inter = h["supply"] !== h["seller"];
  const steps = quote ? ["Quote details", "Costing", "Terms & review"] : inv ? ["Invoice details", "Tax & charges", "Review"] : ["Order details", "Items & delivery", "Review"];
  const required: [string, string][] = [["partyId", "Customer"], ["owner", "Customer Owner"], ["date", "Date"], ["due", quote ? "Valid until" : inv ? "Payment due date" : "Requested delivery"], ...(kind === "so" ? [["poNumber", "Customer PO number"] as [string, string]] : []), ...(inv ? [["supply", "Place of supply"], ["seller", "Your GST state"]] as [string, string][] : [])];

  const field = (k: string, label: string, type = "text") => (
    <label className="text-xs font-semibold">{label} <b className="text-rose-600">*</b><input type={type} value={h[k] ?? ""} onChange={(e) => set(k, e.target.value)} className={BOX} /></label>
  );
  const listHref = `/dashboard/${quote ? "quotations" : inv ? "billing/invoices" : "sales-orders"}`;
  const close = () => { router.push(listHref); };
  const copy = quote ? ["Commercial · Quotation", "Build a commercial offer ready for approval.", "Quotation details"]
    : inv ? ["Commercial · Invoice", "Generate an invoice against order quantities.", "Invoice information"]
    : ["Commercial · Sales order", "Confirm customer demand and delivery schedules.", "Customer order details"];
  const stepper = steps.map((label, i) => ({ id: label, label, hint: i < step ? "Complete" : i === step ? "In progress" : "Not started" }));

  async function next() {
    const missing = required.filter(([k]) => !h[k]).map(([, l]) => l);
    if (missing.length) return setMsg("Required: " + missing.join(", "));
    setMsg("");
    if (step < 2) return setStep(step + 1);
    const full = lines.map((l) => ({ ...l, discountPct: "0" }));
    const result = kind === "inv" ? await createTaxInvoice(h, full, Number(discount)) : await createDoc(kind, h, full, Number(discount));
    if (result.id) router.push(`/dashboard/${quote ? "quotations" : inv ? "billing/invoices" : "sales-orders"}/${result.id}`);
    else setMsg(result.error ?? "Could not create");
  }

  const totals = (
    <dl className="ml-auto grid w-72 grid-cols-2 gap-1 text-sm [&>dd]:text-right">
      <dt>Subtotal</dt><dd>{money(subtotal)}</dd><dt>Discount</dt><dd>- {money(off)}</dd>
      <dt>Taxable value</dt><dd>{money(subtotal - off)}</dd>{inv && !inter ? <><dt>CGST</dt><dd>{money(tax / 2)}</dd><dt>SGST</dt><dd>{money(tax / 2)}</dd></> : <><dt>{inv ? "IGST" : "GST"}</dt><dd>{money(tax)}</dd></>}
      <dt className="text-base font-semibold">Grand total</dt><dd className="text-base font-semibold">{money(subtotal - off + tax)}</dd>
    </dl>
  );

  return (
    <Sheet open onOpenChange={(open) => { if (!open) close(); }}>
      <SheetHeader eyebrow={copy[0]!} title={`Create ${title}`} description={copy[1]!} onClose={close} />
      <Stepper steps={stepper} current={step} completed={Array.from({ length: step }, (_, i) => i)} onStepClick={(i) => i < step && setStep(i)} />
      <SheetBody>
      {step === 0 && (
        <>
        <div className="mb-5 flex items-start justify-between">
          <div><h3 className="text-lg font-bold">{copy[2]}</h3><p className="text-xs text-muted-foreground">Required information for identification and ownership.</p></div>
          <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground">● Draft</span>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground">Customer <b className="text-rose-600">*</b></label>
              <button type="button" className="text-[11px] text-primary hover:underline" onClick={() => setAdding(!adding)}>{adding ? "← Select existing" : "+ New customer"}</button>
            </div>
            {adding ? (
              <div className="flex gap-2">
                <input placeholder="Customer name" value={name} onChange={(e) => setName(e.target.value)} className={BOX} />
                <button type="button" className={BTN} onClick={async () => { if (!name.trim()) return; const id = await newCustomer(kind, name); setAdded([...added, { id, label: name.trim() }]); set("partyId", id); setAdding(false); setName(""); }}>Add</button>
              </div>
            ) : (
              <select value={h["partyId"] ?? ""} onChange={(e) => set("partyId", e.target.value)} className={BOX}>
                <option value="">— Select customer —</option>{Array.from(new Map([...parties, ...added].map((p) => [p.label.trim().toLowerCase(), p])).values()).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            )}
          </div>
          <label className="text-xs font-semibold">Customer Owner <b className="text-rose-600">*</b>
            <input
              type="text"
              value={h["owner"] ?? ""}
              placeholder="Alphabets only"
              onChange={(e) => set("owner", e.target.value.replace(/[^A-Za-z\s]/g, ""))}
              className={BOX}
            />
          </label>
          {kind === "so" && field("poNumber", "Customer PO number")}
          {field("date", quote ? "Quotation date" : inv ? "Invoice date" : "Order date", "date")}
          {field("due", quote ? "Valid until" : inv ? "Payment due date" : "Requested delivery", "date")}
          <label className="text-xs font-semibold">{quote ? "Converted from inquiry" : inv ? "Against sales order" : "Converted from quotation"}
            <select value={h["sourceId"] ?? ""} className={BOX} onChange={async (e) => { const id = e.target.value; set("sourceId", id); if (!id && kind === "inv") return setLines([BLANK]); if (id) await loadSource(id); }}>
              <option value="">None</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select></label>
          {inv && ([["supply", "Place of supply"], ["seller", "Your GST state"]] as const).map(([k, label]) => (
            <label key={k} className="text-xs font-semibold">{label} <b className="text-rose-600">*</b>
              <select value={h[k] ?? ""} onChange={(e) => set(k, e.target.value)} className={BOX}>
                <option value="">Select…</option>{GST_STATES.map((s) => <option key={s.code} value={s.code}>{s.name} ({s.code})</option>)}
              </select></label>
          ))}
          <label className="text-xs font-semibold sm:col-span-2">Internal note<textarea rows={4} placeholder="Add context for reviewers and operations…" value={h["notes"] ?? ""} onChange={(e) => set("notes", e.target.value)} className={BOX} /><span className="text-xs font-normal text-muted-foreground">Visible only to your team.</span></label>
        </div>
        </>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <section className="rounded-xl border border-border bg-card">
            <header className="flex items-center justify-between border-b border-border p-4">
              <div><h3 className="font-bold">{quote ? "Costed items" : inv ? "Invoice items" : "Order items"}</h3><p className="text-xs text-muted-foreground">Add products, quantities, and commercial pricing.</p></div>
              <button type="button" className={BTN} onClick={() => setLines([...lines, BLANK])}>+ Add item</button>
            </header>
            <div className="overflow-x-auto p-3">
              <table className="w-full min-w-[34rem] text-sm">
                <thead><tr className="text-left text-[11px] uppercase text-muted-foreground"><th>Item / description</th><th>Qty</th><th>Unit</th><th>Rate</th><th>GST %</th><th className="text-right">Amount</th><th /></tr></thead>
                <tbody>{lines.map((l, i) => {
                  const change = (k: string, v: string) => setLines(lines.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
                  const pickItem = (itemId: string) => {
                    const item = catalogItems.find((c) => c.id === itemId);
                    if (!item) return;
                    setLines(lines.map((x, j) => j === i ? {
                      ...x,
                      description: `${item.name} (${item.code})`,
                      uom: item.uomCode.toLowerCase() || x.uom,
                      rate: item.sellingPrice ?? item.standardCost ?? x.rate,
                      taxRate: item.gstRate ?? x.taxRate,
                    } : x));
                  };
                  return (
                    <tr key={i} className="border-t border-border">
                      <td className="pr-2 space-y-1">
                        {catalogItems.length > 0 && (
                          <select
                            aria-label="Select from inventory"
                            value=""
                            onChange={(e) => pickItem(e.target.value)}
                            className="mt-1.5 h-8 w-full rounded-md border border-border bg-muted/40 px-2 text-xs text-foreground"
                          >
                            <option value="">Pick stock item…</option>
                            {catalogItems.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code} — {c.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <input aria-label="Description" value={l.description} onChange={(e) => change("description", e.target.value)} className={BOX + " mb-1.5"} />
                      </td>
                      <td className="w-20 pr-2"><input aria-label="Quantity" value={l.qty} onChange={(e) => change("qty", e.target.value)} className={BOX + " mb-1.5"} /></td>
                      <td className="w-24 pr-2"><select aria-label="Unit" value={l.uom.toUpperCase()} onChange={(e) => change("uom", e.target.value)} className={BOX + " mb-1.5"}>
                        {[...new Set([...(l.uom ? [l.uom.toUpperCase()] : []), ...uomOptions])].map((u) => <option key={u} value={u}>{u || "—"}</option>)}
                      </select></td>
                      <td className="w-28 pr-2"><input aria-label="Rate" value={l.rate} onChange={(e) => change("rate", e.target.value)} className={BOX + " mb-1.5"} /></td>
                      <td className="w-20 pr-2"><input aria-label="GST percent" value={l.taxRate} onChange={(e) => change("taxRate", e.target.value)} className={BOX + " mb-1.5"} /></td>
                      <td className="whitespace-nowrap text-right font-semibold">{money(Number(l.qty) * Number(l.rate))}</td>
                      <td className="pl-2"><button type="button" aria-label="Remove item" onClick={() => setLines(lines.filter((_, j) => j !== i))}>×</button></td>
                    </tr>
                  );
                })}</tbody>
              </table>
              <button type="button" className={BTN + " mt-3 text-primary"} onClick={() => setLines([...lines, BLANK])}>+ Add another line item</button>
            </div>
          </section>
          <label className="block w-32 text-xs font-semibold">Discount %<input value={discount} onChange={(e) => setDiscount(e.target.value)} className={BOX} /></label>
          {totals}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="flex gap-3 rounded-xl border border-primary/30 bg-primary/10 p-4">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <div><p className="font-bold text-primary">Ready to {quote ? "submit for approval" : inv ? "generate" : "create"}</p><p className="text-xs text-muted-foreground">Review the summary before continuing.</p></div>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">{title}</p>
            <p className="border-b border-border pb-3 text-lg font-bold">{[...parties, ...added].find((p) => p.id === h["partyId"])?.label}</p>
            <dl className="grid grid-cols-2 gap-3 py-3 [&_dt]:text-xs [&_dt]:text-muted-foreground [&_dd]:font-semibold">
              <div><dt>Customer</dt><dd>{[...parties, ...added].find((p) => p.id === h["partyId"])?.label}</dd></div>
              <div><dt>{quote ? "Valid until" : inv ? "Due date" : "Delivery date"}</dt><dd>{h["due"]}</dd></div>
              <div><dt>Customer Owner</dt><dd>{h["owner"]}</dd></div>
              <div><dt>Status after creation</dt><dd>{quote ? "Pending approval" : "Draft"}</dd></div>
            </dl>
            <div className="flex items-end justify-between border-t border-border pt-3">
              <span className="text-muted-foreground">Grand total</span>
              <span className="text-right"><b className="text-2xl">{money(subtotal - off + tax)}</b><br /><span className="text-xs text-muted-foreground">Includes {money(tax)} tax</span></span>
            </div>
          </div>
          {!inv && <label className="block text-xs font-semibold">Terms &amp; conditions<textarea rows={6} value={h["terms"] ?? ""} onChange={(e) => set("terms", e.target.value)} className={BOX} /></label>}
        </div>
      )}
      <p role="alert" className="mt-3 text-sm text-rose-600">{msg}</p>
      </SheetBody>
      <SheetFooter>
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Not saved yet</span>
        <div className="flex gap-2">
          {step > 0 && <button type="button" className={BTN} onClick={() => setStep(step - 1)}>Back</button>}
          <button type="button" className="qk-btn-primary flex items-center gap-2 rounded-lg px-5 h-9 text-xs font-semibold" onClick={next}>
            {step < 2 ? "Continue" : quote ? "Send for approval" : inv ? "Generate invoice" : "Create sales order"}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </SheetFooter>
    </Sheet>
  );
}
