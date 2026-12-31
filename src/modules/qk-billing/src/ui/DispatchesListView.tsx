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
import { Package, Truck, CheckCircle2, Clock, Plus } from "lucide-react";
import type { DispatchRow } from "../index";

const STATUS_TONE: Record<string, StatusTone> = {
  in_transit: "info",
  arrived: "success",
};

export function DispatchesListView({
  dispatches,
  canCreate,
}: {
  dispatches: DispatchRow[];
  canCreate: boolean;
}) {
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return dispatches;
    return dispatches.filter((d) =>
      [d.dispatchNo, d.deliveryNo ?? "", d.vehicleNo ?? "", d.lrNo ?? "", d.transporterName ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [dispatches, filter]);

  const arrivedCount = dispatches.filter((d) => Boolean(d.actualArrivalAt)).length;
  const transitCount = dispatches.length - arrivedCount;

  const columns: Column<DispatchRow>[] = [
    {
      key: "dispatchNo",
      header: "Dispatch",
      render: (d) => <span className="font-mono text-xs font-semibold text-foreground">{d.dispatchNo}</span>,
    },
    {
      key: "deliveryNo",
      header: "Delivery",
      render: (d) => <span className="font-mono text-xs text-muted-foreground">{d.deliveryNo ?? "—"}</span>,
    },
    { key: "vehicleNo", header: "Vehicle", render: (d) => d.vehicleNo ?? "—" },
    {
      key: "lrNo",
      header: "LR #",
      render: (d) => <span className="font-mono text-xs text-muted-foreground">{d.lrNo ?? "—"}</span>,
    },
    { key: "transporterName", header: "Transporter", render: (d) => d.transporterName ?? "—" },
    { key: "dispatchedAt", header: "Dispatched", render: (d) => dateTiny(d.dispatchedAt) },
    { key: "estimatedArrivalAt", header: "ETA", render: (d) => dateTiny(d.estimatedArrivalAt) },
    {
      key: "state",
      header: "Status",
      render: (d) => (
        <StatusBadge
          status={d.actualArrivalAt ? "arrived" : "in_transit"}
          toneMap={STATUS_TONE}
          label={d.actualArrivalAt ? "Arrived" : "In transit"}
        />
      ),
    },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={filtered}
      getRowKey={(d) => d.id}
      getRowHref={(d) => `/dashboard/billing/dispatches/${d.id}`}
      emptyText="No dispatches yet."
    />
  );

  return (
    <div className="max-w-7xl">
      <PageHeader
        eyebrow="Commercial · Billing"
        eyebrowIcon={Package}
        title="Dispatches"
        subtitle="Manage vehicle shipments, LR numbers, transporters, and transit ETAs."
        actions={
          canCreate ? (
            <Link
              href="/dashboard/billing/dispatches/new"
              data-track="dispatch:new"
              className="qk-btn-primary inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> New dispatch
            </Link>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
        <StatCard label="Total dispatches" value={dispatches.length} icon={Truck} accent="indigo" />
        <StatCard label="In transit" value={transitCount} icon={Clock} accent="sky" />
        <StatCard label="Arrived" value={arrivedCount} icon={CheckCircle2} accent="emerald" />
      </div>

      <ViewTabs
        filterPlaceholder="Filter dispatches..."
        onFilterChange={setFilter}
        views={[
          { id: "table", label: "Table", content: table },
          { id: "timeline", label: "Timeline", content: <TimelineGrid rows={toTimelineItems(filtered, "/dashboard/billing/dispatches")} /> },
        ]}
      />
    </div>
  );
}
