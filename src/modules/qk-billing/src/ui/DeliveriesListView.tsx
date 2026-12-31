"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { StatCard } from "@nimasu/ui";
import {
  PageHeader,
  DataTable,
  ViewTabs,
  TimelineGrid,
  toTimelineItems,
  StatusBadge,
  dateTiny,
  type Column,
  type StatusTone,
} from "@nimasu/qk-shared/ui-kit";
import { Truck, Clock, CheckCircle2, Package, Plus } from "lucide-react";
import type { DeliveryRow } from "../index";

const STATUS_TONE: Record<string, StatusTone> = {
  pending: "neutral",
  packed: "info",
  dispatched: "warning",
  delivered: "success",
  cancelled: "danger",
};

export function DeliveriesListView({
  deliveries,
  canCreate,
}: {
  deliveries: DeliveryRow[];
  canCreate: boolean;
}) {
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return deliveries;
    return deliveries.filter((d) =>
      [d.deliveryNo, d.partyName ?? "", d.soNo ?? "", d.invoiceNo ?? "", d.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [deliveries, filter]);

  const pendingCount = deliveries.filter((d) => d.status === "pending").length;
  const dispatchedCount = deliveries.filter((d) => d.status === "dispatched").length;
  const deliveredCount = deliveries.filter((d) => d.status === "delivered").length;

  const columns: Column<DeliveryRow>[] = [
    {
      key: "deliveryNo",
      header: "Delivery",
      render: (d) => <span className="font-mono text-xs font-semibold text-foreground">{d.deliveryNo}</span>,
    },
    { key: "partyName", header: "Customer", render: (d) => d.partyName ?? "—" },
    {
      key: "soNo",
      header: "Sales order",
      render: (d) => <span className="font-mono text-xs text-muted-foreground">{d.soNo ?? "—"}</span>,
    },
    {
      key: "invoiceNo",
      header: "Invoice",
      render: (d) => <span className="font-mono text-xs text-muted-foreground">{d.invoiceNo ?? "—"}</span>,
    },
    { key: "deliveryDate", header: "Date", render: (d) => dateTiny(d.deliveryDate) },
    {
      key: "status",
      header: "Status",
      render: (d) => <StatusBadge status={d.status} toneMap={STATUS_TONE} />,
    },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={filtered}
      getRowKey={(d) => d.id}
      getRowHref={(d) => `/dashboard/billing/deliveries/${d.id}`}
      emptyText="No deliveries yet."
    />
  );

  return (
    <div className="max-w-7xl">
      <PageHeader
        eyebrow="Commercial · Billing"
        eyebrowIcon={Truck}
        title="Deliveries"
        subtitle="Track outbound delivery schedules, packing readiness, and fulfillment status."
        actions={
          canCreate ? (
            <Link
              href="/dashboard/billing/deliveries/new"
              data-track="delivery:new"
              className="qk-btn-primary inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> New delivery
            </Link>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
        <StatCard label="Pending" value={pendingCount} icon={Clock} accent="amber" />
        <StatCard label="Dispatched" value={dispatchedCount} icon={Package} accent="sky" />
        <StatCard label="Delivered" value={deliveredCount} icon={CheckCircle2} accent="emerald" />
      </div>

      <ViewTabs
        filterPlaceholder="Filter deliveries..."
        onFilterChange={setFilter}
        views={[
          { id: "table", label: "Table", content: table },
          { id: "timeline", label: "Timeline", content: <TimelineGrid rows={toTimelineItems(filtered, "/dashboard/billing/deliveries")} /> },
        ]}
      />
    </div>
  );
}
