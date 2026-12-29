"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PageHeader,
  StatusBadge,
  dateShort,
  type StatusTone,
} from "@nimasu/qk-shared/ui-kit";
import { Package, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";

const STATUS_TONE: Record<string, StatusTone> = {
  in_transit: "info",
  arrived: "success",
};

const toInputDate = (d: Date | string | null | undefined) => {
  if (!d) return "";
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? "" : dt.toISOString().slice(0, 10);
};

export function DispatchDetailView({
  dispatch,
  deliveries,
  allDeliveries = [],
  party,
  canUpdate,
}: {
  dispatch: {
    id: string;
    dispatchNo: string;
    vehicleNo: string | null;
    lrNo: string | null;
    transporterName: string | null;
    dispatchedAt: Date | string;
    estimatedArrivalAt: Date | string | null;
    actualArrivalAt: Date | string | null;
    notes: string | null;
  };
  deliveries: { id: string; deliveryNo: string; status: string; partyName?: string | null }[];
  allDeliveries?: { id: string; deliveryNo: string; partyName: string | null; status: string }[];
  party: { name: string } | null;
  canUpdate: boolean;
}) {
  const router = useRouter();
  const [selectedDeliveryIds, setSelectedDeliveryIds] = useState<string[]>(
    deliveries.map((d) => d.id)
  );
  const [vehicleNo, setVehicleNo] = useState(dispatch.vehicleNo ?? "");
  const [lrNo, setLrNo] = useState(dispatch.lrNo ?? "");
  const [transporterName, setTransporterName] = useState(dispatch.transporterName ?? "");
  const [estimatedArrivalAt, setEstimatedArrivalAt] = useState(toInputDate(dispatch.estimatedArrivalAt));
  const [actualArrivalAt, setActualArrivalAt] = useState(toInputDate(dispatch.actualArrivalAt));
  const [notes, setNotes] = useState(dispatch.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const isArrived = Boolean(dispatch.actualArrivalAt);

  function toggleDelivery(id: string) {
    setSelectedDeliveryIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function save(markArrived = false) {
    setBusy(true);
    setMsg(null);
    const arrival = markArrived ? new Date().toISOString().slice(0, 10) : actualArrivalAt;
    try {
      const res = await fetch(`/api/qk/dispatches/${dispatch.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryIds: selectedDeliveryIds,
          vehicleNo,
          lrNo,
          transporterName,
          estimatedArrivalAt: estimatedArrivalAt || null,
          actualArrivalAt: arrival || null,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to update dispatch");
      if (markArrived) setActualArrivalAt(arrival);
      setMsg({ ok: true, text: markArrived ? "Dispatch marked arrived & all linked deliveries closed." : "Dispatch updated." });
      window.dispatchEvent(new Event("qk:notifications-refresh"));
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Failed to update dispatch" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <Link
          href="/dashboard/billing/dispatches"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to dispatches
        </Link>

        <PageHeader
          eyebrow="Billing & Dispatch · Shipment"
          eyebrowIcon={Package}
          title={dispatch.dispatchNo}
          {...(party ? { subtitle: `Customer(s): ${party.name}` } : {})}
          actions={
            <div className="flex items-center gap-2">
              <StatusBadge
                status={isArrived ? "arrived" : "in_transit"}
                toneMap={STATUS_TONE}
                label={isArrived ? "Arrived" : "In transit"}
              />
              {canUpdate && !isArrived && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => save(true)}
                  className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark arrived &amp; close
                </button>
              )}
            </div>
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 qk-data-card p-5 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Shipment &amp; Transport Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <label className="block">
              <span className="block text-xs font-semibold text-muted-foreground mb-1">Vehicle Number</span>
              <input
                type="text"
                value={vehicleNo}
                disabled={!canUpdate}
                onChange={(e) => setVehicleNo(e.target.value)}
                placeholder="e.g. MH12AB1234"
                className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-muted-foreground mb-1">LR / Docket Number</span>
              <input
                type="text"
                value={lrNo}
                disabled={!canUpdate}
                onChange={(e) => setLrNo(e.target.value)}
                placeholder="LR number"
                className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-muted-foreground mb-1">Transporter Name</span>
              <input
                type="text"
                value={transporterName}
                disabled={!canUpdate}
                onChange={(e) => setTransporterName(e.target.value)}
                placeholder="Logistics partner"
                className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-muted-foreground mb-1">Estimated Arrival (ETA)</span>
              <input
                type="date"
                value={estimatedArrivalAt}
                disabled={!canUpdate}
                onChange={(e) => setEstimatedArrivalAt(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-muted-foreground mb-1">Actual Arrival Date</span>
              <input
                type="date"
                value={actualArrivalAt}
                disabled={!canUpdate}
                onChange={(e) => setActualArrivalAt(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-sm"
              />
            </label>
          </div>

          {allDeliveries.length > 0 && (
            <div>
              <span className="block text-xs font-semibold text-muted-foreground mb-1.5">
                Deliveries in this dispatch ({selectedDeliveryIds.length})
              </span>
              <div className="max-h-44 overflow-y-auto rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background divide-y divide-border/60">
                {allDeliveries.map((d) => (
                  <label key={d.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-accent/40">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={!canUpdate}
                        checked={selectedDeliveryIds.includes(d.id)}
                        onChange={() => toggleDelivery(d.id)}
                      />
                      <span className="font-mono font-semibold text-foreground">{d.deliveryNo}</span>
                      {d.partyName && <span className="text-muted-foreground">· {d.partyName}</span>}
                    </span>
                    <span className="text-[10px] uppercase text-muted-foreground">{d.status}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <label className="block">
            <span className="block text-xs font-semibold text-muted-foreground mb-1">Notes</span>
            <textarea
              rows={3}
              value={notes}
              disabled={!canUpdate}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Transit remarks or POD details..."
              className="w-full rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 py-2 text-sm"
            />
          </label>
          {msg && (
            <p className={`text-xs font-medium ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {msg.text}
            </p>
          )}
          {canUpdate && (
            <button
              type="button"
              disabled={busy}
              onClick={() => save(false)}
              className="qk-btn-primary h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save changes
            </button>
          )}
        </div>

        <div className="qk-data-card p-5 space-y-3 text-sm">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Linked Deliveries ({deliveries.length})
          </h2>
          <div>
            <dt className="text-[11px] text-muted-foreground">Dispatched At</dt>
            <dd className="text-foreground mt-0.5">{dateShort(dispatch.dispatchedAt)}</dd>
          </div>
          <div className="space-y-1.5">
            {deliveries.length === 0 ? (
              <p className="text-xs text-muted-foreground">No deliveries linked.</p>
            ) : (
              deliveries.map((d) => (
                <Link
                  key={d.id}
                  href={`/dashboard/billing/deliveries/${d.id}`}
                  className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-xs hover:bg-accent/50 transition-colors"
                >
                  <span className="font-mono font-semibold text-primary">{d.deliveryNo}</span>
                  <span className="text-[10px] uppercase text-muted-foreground">{d.status}</span>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
