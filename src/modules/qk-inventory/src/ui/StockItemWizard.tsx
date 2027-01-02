"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import {
  Sheet,
  SheetHeader,
  SheetBody,
  SheetFooter,
  Stepper,
} from "@nimasu/qk-shared/ui-kit";
import { Plus, Check, ChevronRight, Package } from "lucide-react";
import type { WarehouseOption, UomOption } from "../index";

const DEFAULT_UOMS: Omit<UomOption, "id">[] = [
  { code: "PCS", name: "Pieces" },
  { code: "NOS", name: "Numbers" },
  { code: "KG", name: "Kilograms" },
  { code: "MTR", name: "Meters" },
  { code: "SET", name: "Sets" },
  { code: "LOT", name: "Lots" },
  { code: "BOX", name: "Boxes" },
];

const STEPS = [
  { id: "identity", label: "Item & SKU", hint: "Classification & unit" },
  { id: "pricing", label: "Pricing & reorder", hint: "Rates, tax & threshold" },
  { id: "stock", label: "Opening stock", hint: "Warehouse & review" },
];

const inputClass =
  "w-full border border-border bg-card text-foreground rounded-lg px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary transition-shadow";

export function StockItemWizard({ warehouses, uoms: initialUoms }: { warehouses: WarehouseOption[]; uoms?: UomOption[] }) {
  const router = useRouter();
  const defaultWh = warehouses.find((w) => w.isDefault) ?? warehouses[0];
  const [open, setOpen] = useState(false);
  const [uoms, setUoms] = useState<Omit<UomOption, "id">[]>(initialUoms && initialUoms.length > 0 ? initialUoms : DEFAULT_UOMS);

  useEffect(() => {
    if (!open) return;
    fetch("/api/qk/inventory/items")
      .then((r) => (r.ok ? r.json() : { uoms: [] }))
      .then((d: { uoms?: UomOption[] }) => {
        if (Array.isArray(d.uoms) && d.uoms.length > 0) setUoms(d.uoms);
      })
      .catch(() => {});
  }, [open]);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<"finished_good" | "raw_material" | "wip" | "consumable">("finished_good");
  const [uomCode, setUomCode] = useState("PCS");
  const [hsn, setHsn] = useState("");

  const [sellingPrice, setSellingPrice] = useState("");
  const [standardCost, setStandardCost] = useState("");
  const [gstRate, setGstRate] = useState("18");
  const [reorderLevel, setReorderLevel] = useState("");

  const [openingQty, setOpeningQty] = useState("");
  const [warehouseId, setWarehouseId] = useState(defaultWh?.id ?? "");
  const [note, setNote] = useState("");

  function reset() {
    setStep(0);
    setCode("");
    setName("");
    setType("finished_good");
    setUomCode("PCS");
    setHsn("");
    setSellingPrice("");
    setStandardCost("");
    setGstRate("18");
    setReorderLevel("");
    setOpeningQty("");
    setWarehouseId(defaultWh?.id ?? "");
    setNote("");
    setError(null);
  }

  function close() {
    setOpen(false);
    reset();
  }

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/qk/inventory/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          type,
          uomCode,
          hsn: hsn.trim() || undefined,
          gstRate: gstRate || null,
          standardCost: standardCost || null,
          sellingPrice: sellingPrice || null,
          reorderLevel: reorderLevel || null,
          openingQty: openingQty || null,
          warehouseId: warehouseId || null,
          note: note.trim() || null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to create stock item");
        return;
      }
      close();
      router.refresh();
    } catch {
      setError("Failed to create stock item");
    } finally {
      setBusy(false);
    }
  }

  function next() {
    setError(null);
    if (step === 0) {
      if (!code.trim() || !name.trim()) {
        setError("SKU code and item name are required");
        return;
      }
      setStep(1);
      return;
    }
    if (step === 1) {
      setStep(2);
      return;
    }
    void submit();
  }

  return (
    <>
      <Button className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold" onClick={() => setOpen(true)} data-track="inventory:new-item">
        <Plus className="h-3.5 w-3.5 mr-1.5" /> Stock item
      </Button>

      <Sheet open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <SheetHeader
          eyebrow="Inventory · Item Master"
          title="Add stock item"
          description="Create an inventory SKU with pricing, reorder alerts, and opening stock."
          onClose={close}
        />
        <Stepper
          steps={STEPS}
          current={step}
          completed={Array.from({ length: step }, (_, i) => i)}
          onStepClick={(s) => {
            if (s <= step) setStep(s);
          }}
        />

        <SheetBody>
          {error && (
            <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">
              {error}
            </div>
          )}

          {step === 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    SKU / Item code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. FG-DSH-100"
                    className={`${inputClass} font-mono uppercase`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Item type
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as typeof type)}
                    className={inputClass}
                  >
                    <option value="finished_good">Finished good</option>
                    <option value="raw_material">Raw material</option>
                    <option value="wip">Work in progress (WIP)</option>
                    <option value="consumable">Consumable</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Item name <span className="text-rose-500">*</span>
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Drive shaft housing"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Unit of measure (UoM)
                  </label>
                  <select
                    value={uomCode}
                    onChange={(e) => setUomCode(e.target.value)}
                    className={inputClass}
                  >
                    {uoms.map((u) => (
                      <option key={u.code} value={u.code}>
                        {u.code} ({u.name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    HSN / SAC code
                  </label>
                  <input
                    value={hsn}
                    onChange={(e) => setHsn(e.target.value)}
                    placeholder="e.g. 8483"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Selling price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    placeholder="e.g. 6850.00"
                    className={inputClass}
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Auto-filled when selected in Inquiries &amp; Quotations.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Standard cost (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={standardCost}
                    onChange={(e) => setStandardCost(e.target.value)}
                    placeholder="e.g. 4218.40"
                    className={inputClass}
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Used for inventory valuation &amp; margin calculations.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Default GST rate (%)
                  </label>
                  <select
                    value={gstRate}
                    onChange={(e) => setGstRate(e.target.value)}
                    className={inputClass}
                  >
                    <option value="0">0% (Exempt)</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Reorder point (min stock)
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={reorderLevel}
                    onChange={(e) => setReorderLevel(e.target.value)}
                    placeholder="e.g. 25"
                    className={inputClass}
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Triggers low-stock alerts when available qty drops below this.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Opening stock quantity
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={openingQty}
                    onChange={(e) => setOpeningQty(e.target.value)}
                    placeholder="0 (optional)"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Target warehouse
                  </label>
                  <select
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    className={inputClass}
                  >
                    {warehouses.length === 0 ? (
                      <option value="">No warehouses found</option>
                    ) : (
                      warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.code})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Opening note
                </label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional reference or bin location"
                  className={inputClass}
                />
              </div>

              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-primary text-primary-foreground grid place-items-center">
                  <Package className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {code || "SKU"} — {name || "New Item"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {uomCode} · Selling ₹{sellingPrice || "0"} · GST {gstRate}%
                    {openingQty ? ` · Opening ${openingQty} ${uomCode}` : ""}
                  </p>
                </div>
              </div>
            </div>
          )}
        </SheetBody>

        <SheetFooter>
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            Available immediately in Inquiries &amp; Quotations
          </span>
          <div className="flex gap-2">
            {step > 0 && (
              <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
                Back
              </Button>
            )}
            <Button type="button" disabled={busy} onClick={next}>
              {busy ? "Saving…" : step < 2 ? "Continue" : "Create stock item"}
              {step < 2 && <ChevronRight className="h-4 w-4 ml-1" />}
            </Button>
          </div>
        </SheetFooter>
      </Sheet>
    </>
  );
}
