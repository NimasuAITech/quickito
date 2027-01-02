"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import { Sheet, SheetHeader, SheetBody, SheetFooter, Stepper } from "@nimasu/qk-shared/ui-kit";
import { Plus, Trash2, Check, ChevronRight } from "lucide-react";
import type { ItemOption, ProcessOption } from "../index";

const inputClass =
  "w-full border border-border bg-card text-foreground rounded-lg px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-shadow";

const STEPS = [
  { id: "details", label: "Finished good", hint: "Product & process" },
  { id: "components", label: "Components", hint: "Materials & scrap" },
  { id: "review", label: "Review", hint: "Confirm & create" },
];

const UOMS = ["PCS", "NOS", "KG", "MTR", "SET", "LOT", "BOX"];

interface LineDraft {
  itemId: string;
  qty: string;
  scrapPct: string;
}

export function BomForm({
  items,
  processes,
}: {
  items: ItemOption[];
  processes: ProcessOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [itemId, setItemId] = useState("");
  const [processId, setProcessId] = useState("");
  const [outputQty, setOutputQty] = useState("1");
  const [uom, setUom] = useState("PCS");
  const [lines, setLines] = useState<LineDraft[]>([{ itemId: "", qty: "1", scrapPct: "0" }]);

  function reset() {
    setStep(0);
    setItemId("");
    setProcessId("");
    setOutputQty("1");
    setUom("PCS");
    setLines([{ itemId: "", qty: "1", scrapPct: "0" }]);
    setError(null);
  }

  function close() {
    setOpen(false);
    reset();
  }

  function updateLine(i: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  function next() {
    setError(null);
    if (step === 0) {
      if (!itemId) {
        setError("Select the finished good this BoM produces");
        return;
      }
      setStep(1);
      return;
    }
    if (step === 1) {
      if (!lines.some((l) => l.itemId)) {
        setError("Add at least one component");
        return;
      }
      setStep(2);
      return;
    }
    void submit();
  }

  async function submit() {
    const components = lines.filter((l) => l.itemId);
    if (!itemId || components.length === 0) {
      setError("Finished good and at least one component are required");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/qk/bom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          processId: processId || null,
          outputQty,
          uom: uom || null,
          components: components.map((l) => ({ itemId: l.itemId, qty: l.qty, scrapPct: l.scrapPct })),
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Create failed");
      const { data } = await res.json();
      close();
      if (data?.id) router.push(`/dashboard/bom/${data.id}`);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  const selectedProduct = items.find((it) => it.id === itemId);
  const selectedProcess = processes.find((p) => p.id === processId);

  return (
    <>
      <Button className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold" onClick={() => setOpen(true)} data-track="bom:new">
        <Plus className="h-3.5 w-3.5 mr-1.5" /> BoM
      </Button>

      <Sheet open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <SheetHeader
          eyebrow="Engineering & Supply · BoM"
          title="Create bill of materials"
          description="Define components and routing for a finished good."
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
                <label className="block text-xs font-semibold text-foreground mb-1.5">Finished good *</label>
                <select value={itemId} onChange={(e) => setItemId(e.target.value)} className={inputClass}>
                  <option value="">— Select item —</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.code} · {it.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Process</label>
                <select value={processId} onChange={(e) => setProcessId(e.target.value)} className={inputClass}>
                  <option value="">— None —</option>
                  {processes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Output qty</label>
                <input type="number" step="any" value={outputQty} onChange={(e) => setOutputQty(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">UoM</label>
                <select value={uom.toUpperCase() || "PCS"} onChange={(e) => setUom(e.target.value)} className={inputClass}>
                  {Array.from(new Set([...(uom ? [uom.toUpperCase()] : []), ...UOMS])).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-foreground">Components *</label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setLines((prev) => [...prev, { itemId: "", qty: "1", scrapPct: "0" }])}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add component
                </Button>
              </div>
              <div className="space-y-2.5">
                {lines.map((l, i) => (
                  <div key={i} className="rounded-xl border border-border bg-muted/20 p-3 grid grid-cols-1 sm:grid-cols-[1fr_90px_90px_auto] gap-2.5 items-end">
                    <label className="text-xs font-medium text-muted-foreground">
                      Component *
                      <select value={l.itemId} onChange={(e) => updateLine(i, { itemId: e.target.value })} className={`${inputClass} mt-1`}>
                        <option value="">— Component —</option>
                        {items.map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.code} · {it.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-medium text-muted-foreground">
                      Qty
                      <input type="number" step="any" value={l.qty} onChange={(e) => updateLine(i, { qty: e.target.value })} className={`${inputClass} mt-1`} />
                    </label>
                    <label className="text-xs font-medium text-muted-foreground">
                      Scrap %
                      <input type="number" step="any" value={l.scrapPct} onChange={(e) => updateLine(i, { scrapPct: e.target.value })} className={`${inputClass} mt-1`} />
                    </label>
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                      className="h-10 w-10 grid place-items-center rounded-lg border border-border bg-card text-muted-foreground hover:text-rose-600"
                      aria-label="Remove component"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-brand-gradient grid place-items-center text-white">
                  <Check className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Ready to create BoM</p>
                  <p className="text-xs text-muted-foreground">Review the finished good and component quantities.</p>
                </div>
              </div>
              <dl className="rounded-xl border border-border divide-y divide-border text-sm">
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Finished good</dt>
                  <dd className="font-semibold">{selectedProduct ? `${selectedProduct.code} · ${selectedProduct.name}` : "—"}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Process</dt>
                  <dd className="font-medium">{selectedProcess ? `${selectedProcess.code} · ${selectedProcess.name}` : "—"}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Output</dt>
                  <dd className="font-medium">{outputQty} {uom}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Components</dt>
                  <dd className="font-medium">{lines.filter((l) => l.itemId).length} item(s)</dd>
                </div>
              </dl>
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
              {busy ? "Saving…" : step < 2 ? "Continue" : "Create BoM"}
              {step < 2 && <ChevronRight className="h-4 w-4 ml-1" />}
            </Button>
          </div>
        </SheetFooter>
      </Sheet>
    </>
  );
}
