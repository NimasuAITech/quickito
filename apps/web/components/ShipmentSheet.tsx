"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet, SheetHeader, SheetBody, SheetFooter } from "@nimasu/qk-shared/ui-kit";
import { createShipment } from "../lib/doc-actions";

const BOX = "mt-1.5 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground";

export function ShipmentSheet({ kind, sources }: { kind: "delivery" | "dispatch"; sources: { id: string; label: string }[] }) {
  const router = useRouter();
  const [h, setH] = useState<Record<string, string>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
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

  return (
    <Sheet open onOpenChange={(open) => { if (!open) close(); }}>
      <SheetHeader
        eyebrow={`Commercial · ${kind}`}
        title={`Create ${kind}`}
        description={delivery ? "Record goods going out against an invoice." : "Select one or more deliveries and record transport details."}
        onClose={close}
      />
      <SheetBody>
        <div className="grid gap-4 sm:grid-cols-2">
          {delivery ? (
            <label className="text-xs font-semibold">Invoice <b className="text-rose-600">*</b>
              <select value={h["sourceId"] ?? ""} onChange={(e) => setH({ ...h, sourceId: e.target.value })} className={BOX}>
                <option value="">— Select —</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
          ) : (
            <div className="sm:col-span-2">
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
          )}
          {field("date", delivery ? "Delivery date" : "Expected arrival", "date")}
          {delivery ? field("notes", "Internal note") : <>{field("vehicleNo", "Vehicle number")}{field("lrNo", "LR number")}{field("transporterName", "Transporter")}</>}
        </div>
        <p role="alert" className="mt-3 text-sm text-rose-600">{msg}</p>
      </SheetBody>
      <SheetFooter>
        <span className="text-[11px] text-muted-foreground">Not saved yet</span>
        <button type="button" className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          onClick={async () => { const error = await createShipment(kind, h, delivery ? undefined : selectedIds); if (error) setMsg(error); else close(); }}>Create {kind}</button>
      </SheetFooter>
    </Sheet>
  );
}
