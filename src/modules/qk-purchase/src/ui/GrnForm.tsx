"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import { Sheet, SheetHeader, SheetBody, SheetFooter, Stepper } from "@nimasu/qk-shared/ui-kit";
import { Plus, Trash2, PackageCheck, Check, ChevronRight } from "lucide-react";
import type { WarehouseOption } from "../index";

const inputClass =
  "w-full border border-border bg-card text-foreground rounded-lg px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-shadow";

const STEPS = [
  { id: "source", label: "PO & warehouse", hint: "Receiving location" },
  { id: "items", label: "Received quantities", hint: "Verify & adjust" },
  { id: "review", label: "Review & post", hint: "Update stock" },
];

const UOMS = ["PCS", "NOS", "KG", "MTR", "SET", "LOT", "BOX"];

export interface ReceivablePoLine {
  poItemId: string;
  itemId: string | null;
  description: string;
  uom: string | null;
  remaining: number;
}
export interface ReceivablePo {
  id: string;
  poNo: string;
  supplierId: string | null;
  supplierName: string | null;
  lines: ReceivablePoLine[];
}

interface LineDraft {
  poItemId: string;
  itemId: string | null;
  description: string;
  uom: string;
  qty: string;
}

export function GrnForm({ pos, warehouses }: { pos: ReceivablePo[]; warehouses: WarehouseOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaultWh = warehouses.find((w) => w.isDefault)?.id ?? warehouses[0]?.id ?? "";
  const [poId, setPoId] = useState("");
  const [warehouseId, setWarehouseId] = useState(defaultWh);
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([]);

  function reset() {
    setStep(0);
    setPoId("");
    setWarehouseId(defaultWh);
    setSupplierInvoiceNo("");
    setLines([]);
    setError(null);
  }

  function close() {
    setOpen(false);
    reset();
  }

  function onPickPo(id: string) {
    setPoId(id);
    const po = pos.find((p) => p.id === id);
    if (!po) {
      setLines([]);
      return;
    }
    setLines(
      po.lines.map((l) => ({
        poItemId: l.poItemId,
        itemId: l.itemId,
        description: l.description,
        uom: (l.uom ?? "PCS").toUpperCase(),
        qty: String(l.remaining),
      }))
    );
  }

  function updateLine(i: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  const selectedPo = pos.find((p) => p.id === poId) ?? null;
  const selectedWh = warehouses.find((w) => w.id === warehouseId) ?? null;

  function next() {
    setError(null);
    if (step === 0) {
      if (!warehouseId) {
        setError("Select a receiving warehouse");
        return;
      }
      setStep(1);
      return;
    }
    if (step === 1) {
      const rows = lines.filter((l) => l.description.trim() && Number(l.qty) > 0);
      if (rows.length === 0) {
        setError("Enter a received qty on at least one line");
        return;
      }
      setStep(2);
      return;
    }
    void submit();
  }

  async function submit() {
    const rows = lines.filter((l) => l.description.trim() && Number(l.qty) > 0);
    if (!warehouseId || rows.length === 0) {
      setError("Warehouse and at least one received line are required");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/qk/purchase/grn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poId: poId || null,
          supplierId: selectedPo?.supplierId ?? null,
          warehouseId,
          supplierInvoiceNo: supplierInvoiceNo || null,
          items: rows.map((l) => ({
            poItemId: l.poItemId || null,
            itemId: l.itemId,
            description: l.description,
            qty: l.qty,
            uom: l.uom || null,
          })),
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Receipt failed");
      close();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Receipt failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold" onClick={() => setOpen(true)} data-track="grn:receive">
        <PackageCheck className="h-3.5 w-3.5 mr-1.5" /> Receive goods
      </Button>

      <Sheet open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <SheetHeader
          eyebrow="Engineering & Supply · Goods Receipt"
          title="Receive goods (GRN)"
          description="Record incoming material against an approved PO and update warehouse stock."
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
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-foreground mb-1.5">Purchase order</label>
                <select value={poId} onChange={(e) => onPickPo(e.target.value)} className={inputClass}>
                  <option value="">— Standalone receipt (no PO) —</option>
                  {pos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.poNo}{p.supplierName ? ` · ${p.supplierName}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Warehouse *</label>
                <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className={inputClass}>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} · {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Supplier invoice #</label>
                <input
                  value={supplierInvoiceNo}
                  onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                  placeholder="Optional"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-foreground">Lines to receive</label>
                {!poId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setLines((p) => [...p, { poItemId: "", itemId: null, description: "", uom: "PCS", qty: "1" }])}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add line
                  </Button>
                )}
              </div>
              {lines.length === 0 ? (
                <p className="text-sm text-muted-foreground py-3">
                  {poId ? "This PO has nothing left to receive." : "Click Add line to record standalone goods received."}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {lines.map((l, i) => (
                    <div key={i} className="rounded-xl border border-border bg-muted/20 p-3 grid grid-cols-1 sm:grid-cols-[1.6fr_90px_95px_auto] gap-2.5 items-end">
                      <label className="text-xs font-medium text-muted-foreground">
                        Description
                        <input
                          value={l.description}
                          onChange={(e) => updateLine(i, { description: e.target.value })}
                          placeholder="Description"
                          className={`${inputClass} mt-1`}
                          readOnly={!!l.poItemId}
                        />
                      </label>
                      <label className="text-xs font-medium text-muted-foreground">
                        Qty
                        <input
                          type="number"
                          step="any"
                          value={l.qty}
                          onChange={(e) => updateLine(i, { qty: e.target.value })}
                          className={`${inputClass} mt-1`}
                        />
                      </label>
                      <label className="text-xs font-medium text-muted-foreground">
                        UoM
                        <select
                          value={l.uom.toUpperCase() || "PCS"}
                          onChange={(e) => updateLine(i, { uom: e.target.value })}
                          className={`${inputClass} mt-1`}
                          disabled={!!l.poItemId}
                        >
                          {Array.from(new Set([...(l.uom ? [l.uom.toUpperCase()] : []), ...UOMS])).map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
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
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-brand-gradient grid place-items-center text-white">
                  <Check className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Ready to post goods receipt</p>
                  <p className="text-xs text-muted-foreground">Stock balances will be credited immediately in the selected warehouse.</p>
                </div>
              </div>
              <dl className="rounded-xl border border-border divide-y divide-border text-sm">
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Purchase order</dt>
                  <dd className="font-mono font-semibold">{selectedPo?.poNo ?? "Standalone"}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Warehouse</dt>
                  <dd className="font-medium">{selectedWh ? `${selectedWh.code} · ${selectedWh.name}` : "—"}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Supplier invoice #</dt>
                  <dd className="font-medium">{supplierInvoiceNo || "—"}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Lines received</dt>
                  <dd className="font-medium">{lines.filter((l) => l.description.trim() && Number(l.qty) > 0).length} item(s)</dd>
                </div>
              </dl>
            </div>
          )}
        </SheetBody>

        <SheetFooter>
          <span className="text-xs text-muted-foreground">Updates warehouse stock on post</span>
          <div className="flex gap-2">
            {step > 0 && (
              <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
                Back
              </Button>
            )}
            <Button type="button" className="qk-btn-primary h-9 px-4 rounded-lg text-xs font-semibold" disabled={busy} onClick={next}>
              {busy ? "Posting…" : step < 2 ? "Continue" : "Post GRN"}
              {step < 2 && <ChevronRight className="h-4 w-4 ml-1" />}
            </Button>
          </div>
        </SheetFooter>
      </Sheet>
    </>
  );
}
