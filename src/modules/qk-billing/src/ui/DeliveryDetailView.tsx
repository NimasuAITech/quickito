"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PageHeader,
  StatusBadge,
  DataTable,
  dateShort,
  type Column,
  type StatusTone,
} from "@nimasu/qk-shared/ui-kit";
import { Truck, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";

const STATUS_TONE: Record<string, StatusTone> = {
  pending: "neutral",
  packed: "info",
  dispatched: "warning",
  delivered: "success",
  cancelled: "danger",
};

const toInputDate = (d: Date | string | null | undefined) => {
  if (!d) return "";
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? "" : dt.toISOString().slice(0, 10);
};

export function DeliveryDetailView({
  delivery,
  party,
  so,
  invoice,
  dispatches,
  canUpdate,
}: {
  delivery: {
    id: string;
    deliveryNo: string;
    status: string;
    deliveryDate: Date | string;
    expectedDeliveryAt: Date | string | null;
    deliveryAddress: string | null;
    notes: string | null;
  };
  party: { name: string } | null;
  so: { id: string; soNo: string } | null;
  invoice: { id: string; invoiceNo: string } | null;
  dispatches: any[];
  canUpdate: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(delivery.status);
  const [deliveryDate, setDeliveryDate] = useState(toInputDate(delivery.deliveryDate));
  const [expectedDeliveryAt, setExpectedDeliveryAt] = useState(toInputDate(delivery.expectedDeliveryAt));
  const [deliveryAddress, setDeliveryAddress] = useState(delivery.deliveryAddress ?? "");
  const [notes, setNotes] = useState(delivery.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const isClosed = delivery.status === "delivered" || delivery.status === "cancelled";

  async function save(overrideStatus?: string) {
    setBusy(true);
    setMsg(null);
    const nextStatus = overrideStatus ?? status;
    try {
      const res = await fetch(`/api/qk/deliveries/${delivery.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          deliveryDate: deliveryDate || null,
          expectedDeliveryAt: expectedDeliveryAt || null,
          deliveryAddress,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to update delivery");
      setStatus(nextStatus);
      setMsg({ ok: true, text: "Delivery updated." });
      window.dispatchEvent(new Event("qk:notifications-refresh"));
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Failed to update delivery" });
    } finally {
      setBusy(false);
    }
  }

  const dispatchCols: Column<any>[] = [
    { key: "dispatchNo", header: "Dispatch #", render: (d) => <span className="font-mono text-xs font-semibold">{d.dispatchNo}</span> },
    { key: "vehicleNo", header: "Vehicle", render: (d) => d.vehicleNo ?? "—" },
    { key: "transporterName", header: "Transporter", render: (d) => d.transporterName ?? "—" },
    { key: "dispatchedAt", header: "Dispatched", render: (d) => dateShort(d.dispatchedAt) },
  ];

  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <Link
          href="/dashboard/billing/deliveries"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to deliveries
        </Link>

        <PageHeader
          eyebrow="Billing & Dispatch · Delivery"
          eyebrowIcon={Truck}
          title={delivery.deliveryNo}
          {...(party ? { subtitle: `Customer: ${party.name}` } : {})}
          actions={
            <div className="flex items-center gap-2">
              <StatusBadge status={delivery.status} toneMap={STATUS_TONE} />
              {canUpdate && !isClosed && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => save("delivered")}
                  className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark delivered &amp; close
                </button>
              )}
            </div>
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 qk-data-card p-5 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Delivery Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <label className="block">
              <span className="block text-xs font-semibold text-muted-foreground mb-1">Status</span>
              <select
                value={status}
                disabled={!canUpdate}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-sm"
              >
                <option value="pending">Pending</option>
                <option value="packed">Packed</option>
                <option value="dispatched">Dispatched</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-muted-foreground mb-1">Delivery Date</span>
              <input
                type="date"
                value={deliveryDate}
                disabled={!canUpdate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-muted-foreground mb-1">Expected Delivery</span>
              <input
                type="date"
                value={expectedDeliveryAt}
                disabled={!canUpdate}
                onChange={(e) => setExpectedDeliveryAt(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-muted-foreground mb-1">Delivery Address</span>
              <input
                type="text"
                value={deliveryAddress}
                disabled={!canUpdate}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Destination address"
                className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-sm"
              />
            </label>
          </div>
          <label className="block">
            <span className="block text-xs font-semibold text-muted-foreground mb-1">Notes</span>
            <textarea
              rows={3}
              value={notes}
              disabled={!canUpdate}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery instructions or remarks..."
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
              onClick={() => save()}
              className="qk-btn-primary h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save changes
            </button>
          )}
        </div>

        <div className="qk-data-card p-5 space-y-3 text-sm">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Linked References
          </h2>
          <div>
            <dt className="text-[11px] text-muted-foreground">Customer</dt>
            <dd className="font-semibold text-foreground mt-0.5">{party?.name ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted-foreground">Sales Order</dt>
            <dd className="mt-0.5 font-mono text-xs">
              {so ? (
                <Link href={`/dashboard/sales-orders/${so.id}`} className="text-primary hover:underline">
                  {so.soNo}
                </Link>
              ) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted-foreground">Invoice</dt>
            <dd className="mt-0.5 font-mono text-xs">
              {invoice ? (
                <Link href={`/dashboard/billing/invoices/${invoice.id}`} className="text-primary hover:underline">
                  {invoice.invoiceNo}
                </Link>
              ) : "—"}
            </dd>
          </div>
        </div>
      </div>

      <div className="qk-data-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Dispatches
          </h2>
        </div>
        <DataTable
          columns={dispatchCols}
          rows={dispatches}
          getRowKey={(d) => d.id}
          getRowHref={(d) => `/dashboard/billing/dispatches/${d.id}`}
          emptyText="No dispatches linked to this delivery yet."
        />
      </div>
    </div>
  );
}
