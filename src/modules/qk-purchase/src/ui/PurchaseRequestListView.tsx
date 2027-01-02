"use client";

import { StatCard } from "@nimasu/ui";
import { PageHeader, DataTable, ViewTabs, AIInsightBanner, StatusBadge, moneyInr, dateShort, type Column, type StatusTone } from "@nimasu/qk-shared/ui-kit";
import { ClipboardList, PackageOpen, IndianRupee, CheckCircle2 } from "lucide-react";
import type { PurchaseRequestRow, QkPurchaseMetrics, ItemOption } from "../index";
import { PurchaseRequestForm } from "./PurchaseRequestForm";
import { AutoReorderButton } from "./AutoReorderButton";

const STATUS_TONE: Record<string, StatusTone> = {
  draft: "neutral",
  submitted: "info",
  ordered: "success",
  cancelled: "danger",
};

export function PurchaseRequestListView({
  requests,
  metrics,
  items,
  canCreate,
}: {
  requests: PurchaseRequestRow[];
  metrics: QkPurchaseMetrics;
  items: ItemOption[];
  canCreate: boolean;
}) {
  const columns: Column<PurchaseRequestRow>[] = [
    { key: "prNo", header: "PR No.", render: (r) => <span className="font-mono text-xs font-semibold text-foreground">{r.prNo}</span> },
    { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} toneMap={STATUS_TONE} /> },
    { key: "source", header: "Source", render: (r) => (r.source === "auto" ? "Auto" : "Manual") },
    { key: "itemCount", header: "Items", align: "right", render: (r) => r.itemCount },
    { key: "neededBy", header: "Needed by", render: (r) => dateShort(r.neededBy) },
    { key: "createdAt", header: "Created", render: (r) => dateShort(r.createdAt) },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={requests}
      getRowKey={(r) => r.id}
      getRowHref={(r) => `/dashboard/purchase/requests/${r.id}`}
      emptyText="No purchase requests yet."
    />
  );

  return (
    <div className="max-w-6xl">
      <PageHeader
        eyebrow="Engineering & Supply"
        eyebrowIcon={ClipboardList}
        title="Purchase requests"
        subtitle="Raise indents and auto-draft from low stock."
        actions={
          canCreate ? (
            <div className="flex items-center gap-2">
              <AutoReorderButton />
              <PurchaseRequestForm items={items} />
            </div>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Open requests" value={metrics.openPrCount} icon={ClipboardList} accent="sky" />
        <StatCard label="Pending approvals" value={metrics.pendingApprovalCount} icon={PackageOpen} accent="amber" />
        <StatCard label="Awaiting approval" value={moneyInr(metrics.pendingApprovalValue)} icon={IndianRupee} accent="indigo" />
        <StatCard label="Top supplier" value={metrics.topSuppliers[0]?.name ?? "—"} icon={CheckCircle2} accent="emerald" {...(metrics.topSuppliers[0] ? { description: moneyInr(metrics.topSuppliers[0].value) } : {})} />
      </div>

      <AIInsightBanner
        moduleKey="purchase_requests"
        snapshot={{
          openPrCount: metrics.openPrCount,
          pendingApprovalCount: metrics.pendingApprovalCount,
          rows: requests.slice(0, 10).map((r) => ({
            id: r.id,
            prNo: r.prNo,
            status: r.status,
            source: r.source,
            itemCount: r.itemCount,
            neededBy: r.neededBy,
          })),
        }}
      />

      <ViewTabs views={[{ id: "table", label: "Table", content: table }]} />
    </div>
  );
}

