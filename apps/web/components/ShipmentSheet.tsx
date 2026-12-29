"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet, SheetHeader, SheetBody, SheetFooter } from "@nimasu/qk-shared/ui-kit";
import { createShipment } from "../lib/doc-actions";

const BOX = "mt-1.5 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground";

export function ShipmentSheet({ kind, sources }: { kind: "delivery" | "dispatch"; sources: { id: string; label: string }[] }) {
  const router = useRouter();
  const [h, setH] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const delivery = kind === "delivery";
  const list = `/dashboard/billing/${delivery ? "deliveries" : "dispatches"}`;
  const close = () => router.push(list);
  const field = (k: string, label: string, type = "text") => (
    <label className="text-xs font-semibold">{label}<input type={type} value={h[k] ?? ""} onChange={(e) => setH({ ...h, [k]: e.target.value })} className={BOX} /></label>
  );
  return (
    <Sheet open onOpenChange={(open) => { if (!open) close(); }}>
      <SheetHeader eyebrow={`Commercial · ${kind}`} title={`Create ${kind}`} description={delivery ? "Record goods going out against an invoice." : "Record transport details for a delivery."} onClose={close} />
      <SheetBody>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold">{delivery ? "Invoice" : "Delivery"} <b className="text-rose-600">*</b>
            <select value={h["sourceId"] ?? ""} onChange={(e) => setH({ ...h, sourceId: e.target.value })} className={BOX}>
              <option value="">— Select —</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select></label>
          {field("date", delivery ? "Delivery date" : "Expected arrival", "date")}
          {delivery ? field("notes", "Internal note") : <>{field("vehicleNo", "Vehicle number")}{field("lrNo", "LR number")}{field("transporterName", "Transporter")}</>}
        </div>
        <p role="alert" className="mt-3 text-sm text-rose-600">{msg}</p>
      </SheetBody>
      <SheetFooter>
        <span className="text-[11px] text-muted-foreground">Not saved yet</span>
        <button type="button" className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          onClick={async () => { const error = await createShipment(kind, h); if (error) setMsg(error); else close(); }}>Create {kind}</button>
      </SheetFooter>
    </Sheet>
  );
}
