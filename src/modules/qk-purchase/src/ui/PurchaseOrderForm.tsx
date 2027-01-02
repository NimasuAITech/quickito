"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import { Sheet, SheetHeader, SheetBody, SheetFooter, Stepper } from "@nimasu/qk-shared/ui-kit";
import { Plus, Trash2, Check, ChevronRight } from "lucide-react";
import type { SupplierOption, ItemOption } from "../index";

const inputClass =
  "w-full border border-border bg-card text-foreground rounded-lg px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-shadow";

const STEPS = [
  { id: "supplier", label: "Supplier & dates", hint: "Vendor & delivery" },
  { id: "items", label: "Order items", hint: "Pricing & tax" },
  { id: "review", label: "Review & approve", hint: "Send to admin/owner" },
];

const UOMS = ["PCS", "NOS", "KG", "MTR", "SET", "LOT", "BOX"];

interface LineDraft {
  itemId: string;
  description: string;
  qty: string;
  rate: string;
  taxRate: string;
  hsn: string;
  uom: string;
}

function emptyLine(): LineDraft {
  return { itemId: "", description: "", qty: "1", rate: "0", taxRate: "18", hsn: "", uom: "PCS" };
}

export function PurchaseOrderForm({ suppliers, items }: { suppliers: SupplierOption[]; items: ItemOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [supplierId, setSupplierId] = useState("");
  const [expectedBy, setExpectedBy] = useState("");
  const [submitForApproval, setSubmitForApproval] = useState(true);
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);

  function reset() {
    setStep(0);
    setSupplierId("");
    setExpectedBy("");
    setSubmitForApproval(true);
    setLines([emptyLine()]);
    setError(null);
  }

  function close() {
    setOpen(false);
    reset();
  }

  function updateLine(i: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  function onPickItem(i: number, itemId: string) {
    const it = items.find((x) => x.id === itemId);
    updateLine(i, {
      itemId,
      description: it ? it.name : lines[i]?.description ?? "",
      rate: it?.standardCost ?? lines[i]?.rate ?? "0",
      taxRate: it?.gstRate ?? lines[i]?.taxRate ?? "18",
      hsn: it?.hsn ?? lines[i]?.hsn ?? "",
      uom: (it?.uom ?? lines[i]?.uom ?? "PCS").toUpperCase(),
    });
  }

  function next() {
    setError(null);
    if (step === 0) {
      setStep(1);
      return;
    }
    if (step === 1) {
      if (!lines.some((l) => l.description.trim())) {
        setError("Add at least one line item");
        return;
      }
      setStep(2);
      return;
    }
    void submit();
  }

  async function submit() {
    const rows = lines.filter((l) => l.description.trim());
    if (rows.length === 0) {
      setError("Add at least one line item");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/qk/purchase/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: supplierId || null,
          expectedBy: expectedBy || null,
          submitForApproval,
          items: rows.map((l) => ({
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
      close();
      if (data?.id) router.push(`/dashboard/purchase/orders/${data.id}`);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  const grandTotal = lines.reduce(
    (sum, l) => sum + (Number(l.qty) || 0) * (Number(l.rate) || 0) * (1 + (Number(l.taxRate) || 0) / 100),
    0
  );
  const selectedSupplier = suppliers.find((s) => s.id === supplierId);

  return (
    <>
      <Button className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold" onClick={() => setOpen(true)} data-track="purchase-order:new">
        <Plus className="h-3.5 w-3.5 mr-1.5" /> PO
      </Button>

      <Sheet open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <SheetHeader
          eyebrow="Engineering & Supply · Purchase Order"
          title="Create purchase order"
          description="Issue a supplier order and send it for Admin/Owner approval."
          onClose={close}
        />
        <Stepper
          steps={STEPS}
          current={step}
          completed={Array.from({ length: step }, (_, i) => i)}
          onStepClick={(s) => s <= step && setStep(s)}
        />

        <SheetBody>
          {error && (
            <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">
              {error}
            </div>
          )}

          {step === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Supplier</label>
                <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inputClass}>
                  <option value="">— Select supplier —</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Expected delivery</label>
                <input type="date" value={expectedBy} onChange={(e) => setExpectedBy(e.target.value)} className={inputClass} />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-foreground">Line items *</label>
                <Button type="button" variant="outline" size="sm" onClick={() => setLines((p) => [...p, emptyLine()])}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add item
                </Button>
              </div>
              <div className="space-y-2.5">
                {lines.map((l, i) => (
                  <div key={i} className="rounded-xl border border-border bg-muted/20 p-3 grid grid-cols-2 sm:grid-cols-[1.6fr_80px_90px_95px_75px_auto] gap-2.5 items-end">
                    <div className="col-span-2 sm:col-span-1 space-y-1.5">
                      <select value={l.itemId} onChange={(e) => onPickItem(i, e.target.value)} className={inputClass}>
                        <option value="">— Item / free text —</option>
                        {items.map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.code} · {it.name}
                          </option>
                        ))}
                      </select>
                      <input
                        value={l.description}
                        onChange={(e) => updateLine(i, { description: e.target.value })}
                        placeholder="Description *"
                        className={inputClass}
                      />
                    </div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Qty
                      <input type="number" step="any" value={l.qty} onChange={(e) => updateLine(i, { qty: e.target.value })} className={`${inputClass} mt-1`} />
                    </label>
                    <label className="text-xs font-medium text-muted-foreground">
                      UoM
                      <select value={l.uom.toUpperCase() || "PCS"} onChange={(e) => updateLine(i, { uom: e.target.value })} className={`${inputClass} mt-1`}>
                        {Array.from(new Set([...(l.uom ? [l.uom.toUpperCase()] : []), ...UOMS])).map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-medium text-muted-foreground">
                      Rate (₹)
                      <input type="number" step="any" value={l.rate} onChange={(e) => updateLine(i, { rate: e.target.value })} className={`${inputClass} mt-1`} />
                    </label>
                    <label className="text-xs font-medium text-muted-foreground">
                      Tax %
                      <input type="number" step="any" value={l.taxRate} onChange={(e) => updateLine(i, { taxRate: e.target.value })} className={`${inputClass} mt-1`} />
                    </label>
                    <button
                      type="button"
                      onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))}
                      className="h-10 w-10 grid place-items-center rounded-lg border border-border bg-card text-muted-foreground hover:text-rose-600"
                      aria-label="Remove line"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-brand-gradient grid place-items-center text-white">
                  <Check className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {submitForApproval ? "Ready to submit for Admin/Owner approval" : "Ready to save as draft"}
                  </p>
                  <p className="text-xs text-muted-foreground">Review supplier and total value before creating.</p>
                </div>
              </div>
              <dl className="rounded-xl border border-border divide-y divide-border text-sm">
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Supplier</dt>
                  <dd className="font-semibold">{selectedSupplier?.name ?? "—"}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Expected by</dt>
                  <dd className="font-medium">{expectedBy || "—"}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Line items</dt>
                  <dd className="font-medium">{lines.filter((l) => l.description.trim()).length} item(s)</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Total (incl. tax)</dt>
                  <dd className="font-bold tabular-nums">₹{grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</dd>
                </div>
              </dl>
              <label className="flex items-start gap-2.5 rounded-xl border border-border p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={submitForApproval}
                  onChange={(e) => setSubmitForApproval(e.target.checked)}
                  className="mt-0.5 rounded border-border"
                />
                <span>
                  <strong className="block text-foreground">Send for Admin/Owner approval immediately</strong>
                  <span className="text-muted-foreground">Sets status to pending approval so an Admin or Owner can approve or reject.</span>
                </span>
              </label>
            </div>
          )}
        </SheetBody>

        <SheetFooter>
          <span className="text-xs text-muted-foreground">Not saved yet</span>
          <div className="flex gap-2">
            {step > 0 && (
              <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
                Back
              </Button>
            )}
            <Button type="button" className="qk-btn-primary h-9 px-4 rounded-lg text-xs font-semibold" disabled={busy} onClick={next}>
              {busy ? "Saving…" : step < 2 ? "Continue" : submitForApproval ? "Send for approval" : "Create draft PO"}
              {step < 2 && <ChevronRight className="h-4 w-4 ml-1" />}
            </Button>
          </div>
        </SheetFooter>
      </Sheet>
    </>
  );
}
