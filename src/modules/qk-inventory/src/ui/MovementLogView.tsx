"use client";

import { PageHeader, DataTable, ViewTabs, TimelineGrid, toTimelineItems, StatusBadge, dateShort, type Column, type StatusTone } from "@nimasu/qk-shared/ui-kit";
import { History } from "lucide-react";
import type { MovementRow } from "../index";

const TYPE_TONE: Record<string, StatusTone> = {
  in: "success",
  out: "danger",
  adjust: "warning",
  transfer: "info",
};

export function MovementLogView({ movements }: { movements: MovementRow[] }) {
  const columns: Column<MovementRow>[] = [
    { key: "createdAt", header: "Date", render: (m) => dateShort(m.createdAt) },
    { key: "itemName", header: "Item", render: (m) => <span><span className="font-mono text-xs text-muted-foreground">{m.itemCode}</span> {m.itemName}</span> },
    { key: "warehouseName", header: "Warehouse" },
    { key: "movementType", header: "Type", render: (m) => <StatusBadge status={m.movementType} toneMap={TYPE_TONE} /> },
    {
      key: "quantityChange",
      header: "Qty",
      align: "right",
      render: (m) => (
        <span className={`font-medium tabular-nums ${Number(m.quantityChange) < 0 ? "text-rose-600" : "text-emerald-600"}`}>
          {Number(m.quantityChange) > 0 ? "+" : ""}{Number(m.quantityChange)}
        </span>
      ),
    },
    { key: "reasonCode", header: "Reason", render: (m) => m.reasonCode ?? "—" },
    { key: "note", header: "Note", render: (m) => m.note ?? "—" },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={movements}
      pageSize={15}
      getRowKey={(m) => m.id}
      emptyText="No movements recorded yet."
    />
  );

  return (
    <div className="max-w-7xl">
      <PageHeader
        eyebrow="Production & Control"
        eyebrowIcon={History}
        title="Stock movements"
        subtitle="Immutable ledger of all stock changes."
      />
      <ViewTabs
        views={[
          { id: "table", label: "Table", content: table },
          { id: "timeline", label: "Timeline", content: <TimelineGrid rows={toTimelineItems(movements, null)} /> },
        ]}
      />
    </div>
  );
}

