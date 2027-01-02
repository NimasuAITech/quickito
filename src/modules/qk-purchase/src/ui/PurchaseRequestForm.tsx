"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import { Sheet, SheetHeader, SheetBody, SheetFooter, Stepper } from "@nimasu/qk-shared/ui-kit";
import { Plus, Trash2, Check, ChevronRight } from "lucide-react";
import type { ItemOption } from "../index";

const inputClass =
  "w-full border border-border bg-card text-foreground rounded-lg px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-shadow";

const STEPS = [
  { id: "details", label: "Request details", hint: "Timeline & notes" },
  { id: "items", label: "Requested items", hint: "Materials & qty" },
  { id: "review", label: "Review", hint: "Confirm & create" },
];

const UOMS = ["PCS", "NOS", "KG", "MTR", "SET", "LOT", "BOX"];

interface LineDraft {
  itemId: string;
  description: string;
  qty: string;
  uom: string;
}

function emptyLine(): LineDraft {
  return { itemId: "", description: "", qty: "1", uom: "PCS" };
}

export function PurchaseRequestForm({ items }: { items: ItemOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [neededBy, setNeededBy] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);

  function reset() {
    setStep(0);
    setNeededBy("");
    setNotes("");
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
        setError("Add at least one requested item");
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
      const res = await fetch("/api/qk/purchase/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          neededBy: neededBy || null,
          notes: notes || null,
          items: rows.map((l) => ({
            itemId: l.itemId || null,
            description: l.description,
            qty: l.qty,
            uom: l.uom || null,
          })),
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Create failed");
      const { data } = await res.json();
      close();
      if (data?.id) router.push(`/dashboard/purchase/requests/${data.id}`);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold" onClick={() => setOpen(true)} data-track="purchase-request:new">
        <Plus className="h-3.5 w-3.5 mr-1.5" /> PR
      </Button>

      <Sheet open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <SheetHeader
          eyebrow="Engineering & Supply · Purchase Request"
          title="Create purchase request"
          description="Request materials or spares for procurement before raising a PO."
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
                <label className="block text-xs font-semibold text-foreground mb-1.5">Needed by</label>
                <input type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} className={inputClass} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-foreground mb-1.5">Notes / justification</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional reason, project, or department..."
                  className="w-full border border-border bg-card text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-foreground">Items *</label>
                <Button type="button" variant="outline" size="sm" onClick={() => setLines((p) => [...p, emptyLine()])}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add item
                </Button>
              </div>
              <div className="space-y-2.5">
                {lines.map((l, i) => (
                  <div key={i} className="rounded-xl border border-border bg-muted/20 p-3 grid grid-cols-1 sm:grid-cols-[1.6fr_90px_100px_auto] gap-2.5 items-end">
                    <div className="space-y-1.5">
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
            <div className="space-y-3">
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-brand-gradient grid place-items-center text-white">
                  <Check className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Ready to create purchase request</p>
                  <p className="text-xs text-muted-foreground">Review requested items before saving.</p>
                </div>
              </div>
              <dl className="rounded-xl border border-border divide-y divide-border text-sm">
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Needed by</dt>
                  <dd className="font-medium">{neededBy || "—"}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted-foreground">Line items</dt>
                  <dd className="font-medium">{lines.filter((l) => l.description.trim()).length} item(s)</dd>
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
              {busy ? "Saving…" : step < 2 ? "Continue" : "Create PR"}
              {step < 2 && <ChevronRight className="h-4 w-4 ml-1" />}
            </Button>
          </div>
        </SheetFooter>
      </Sheet>
    </>
  );
}
