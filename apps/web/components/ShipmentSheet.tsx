"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet, SheetHeader, SheetBody, SheetFooter } from "@nimasu/qk-shared/ui-kit";
import { createShipment, deliverySourcePreview } from "../lib/doc-actions";

const BOX = "mt-1.5 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground";

export function ShipmentSheet({
  kind,
  sources,
  warehouses = [],
}: {
  kind: "delivery" | "dispatch";
  sources: { id: string; label: string }[];
  warehouses?: { id: string; code: string; name: string; isDefault: boolean }[];
}) {
  const router = useRouter();
  const defaultWh = warehouses.find((w) => w.isDefault) ?? warehouses[0];
  const [h, setH] = useState<Record<string, string>>({
    date: new Date().toISOString().slice(0, 10),
    warehouseId: defaultWh?.id ?? "",
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [preview, setPreview] = useState<{
    partyName: string;
    soNo: string | null;
    address: string;
    items: { description: string; qty: string; uom: string }[];
  } | null>(null);
  const [msg, setMsg] = useState("");
  const delivery = kind === "delivery";
  const list = `/dashboard/billing/${delivery ? "deliveries" : "dispatches"}`;
  const close = () => router.push(list);
  const field = (k: string, label: string, type = "text") => (
    <label className="text-xs font-semibold">{label}<input type={type} value={h[k] ?? ""} onChange={(e) => setH({ ...h, [k]: e.target.value })} className={BOX} /></label>
  );
  const toggleDelivery = (id: string) => {
    setSelectedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const handleInvoiceChange = async (invoiceId: string) => {
    setH((prev) => ({ ...prev, sourceId: invoiceId }));
    if (!invoiceId) {
      setPreview(null);
      return;
    }
    const info = await deliverySourcePreview(invoiceId).catch(() => null);
    if (info) {
      setPreview(info);
      if (info.address) {
        setH((prev) => ({ ...prev, sourceId: invoiceId, deliveryAddress: info.address }));
      }
    }
  };

  return (
    <Sheet open onOpenChange={(open) => { if (!open) close(); }}>
      <SheetHeader
        eyebrow={`Commercial · ${kind}`}
        title={`Create ${kind}`}
        description={delivery ? "Record goods going out against an invoice." : "Select one or more deliveries, warehouse, and transport details."}
        onClose={close}
      />
      <SheetBody>
        <div className="grid gap-4 sm:grid-cols-2">
          {delivery ? (
            <label className="text-xs font-semibold sm:col-span-2">Invoice <b className="text-rose-600">*</b>
              <select value={h["sourceId"] ?? ""} onChange={(e) => void handleInvoiceChange(e.target.value)} className={BOX}>
                <option value="">— Select invoice —</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
          ) : (
            <div className="sm:col-span-2 space-y-3">
              <div>
                <span className="text-xs font-semibold block mb-1.5">
                  Deliveries <b className="text-rose-600">*</b> ({selectedIds.length} selected)
                </span>
                <div className="max-h-40 overflow-y-auto rounded-lg border border-border bg-card divide-y divide-border/60">
                  {sources.length === 0 ? (
                    <p className="p-3 text-xs text-muted-foreground">No deliveries available.</p>
                  ) : (
                    sources.map((s) => (
                      <label key={s.id} className="flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-accent/50">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(s.id)}
                          onChange={() => toggleDelivery(s.id)}
                          className="rounded border-border"
                        />
                        <span className="font-mono font-medium text-foreground">{s.label}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
              {warehouses.length > 0 && (
                <label className="text-xs font-semibold block">
                  Dispatch from warehouse (deducts stock)
                  <select value={h["warehouseId"] ?? ""} onChange={(e) => setH({ ...h, warehouseId: e.target.value })} className={BOX}>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}

          {delivery && preview && (
            <div className="sm:col-span-2 rounded-lg border border-border bg-muted/30 p-3 space-y-2 text-xs">
              <div className="flex flex-wrap gap-x-6 gap-y-1">
                <span><strong className="text-muted-foreground">Customer:</strong> {preview.partyName}</span>
                {preview.soNo && <span><strong className="text-muted-foreground">Sales order:</strong> <span className="font-mono">{preview.soNo}</span></span>}
              </div>
              {preview.items.length > 0 && (
                <div className="border-t border-border/60 pt-2 space-y-1">
                  <span className="font-semibold text-muted-foreground uppercase text-[10px]">Items in delivery</span>
                  {preview.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>{it.description}</span>
                      <span className="font-mono font-medium">{it.qty} {it.uom}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {field("date", delivery ? "Delivery date" : "Expected arrival", "date")}
          {delivery ? (
            <>
              {field("deliveryAddress", "Delivery address")}
              <div className="sm:col-span-2">{field("notes", "Internal note")}</div>
            </>
          ) : (
            <>{field("vehicleNo", "Vehicle number")}{field("lrNo", "LR number")}{field("transporterName", "Transporter")}</>
          )}
        </div>
        <p role="alert" className="mt-3 text-sm text-rose-600">{msg}</p>
      </SheetBody>
      <SheetFooter>
        <span className="text-[11px] text-muted-foreground">{delivery ? "Not saved yet" : "Dispatches selected deliveries & updates warehouse stock"}</span>
        <button type="button" className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          onClick={async () => { const error = await createShipment(kind, h, delivery ? undefined : selectedIds); if (error) setMsg(error); else close(); }}>Create {kind}</button>
      </SheetFooter>
    </Sheet>
  );
}
