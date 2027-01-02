"use client";

import { StatCard, Button } from "@nimasu/ui";
import { PageHeader, DataTable, ViewTabs, AIInsightBanner, StatusBadge, moneyInr, dateShort, type Column, type StatusTone } from "@nimasu/qk-shared/ui-kit";
import { ShoppingBag, IndianRupee, Clock, Truck, Sparkles } from "lucide-react";
import Link from "next/link";
import type { PurchaseOrderRow, QkPurchaseMetrics, SupplierOption, ItemOption } from "../index";
import { PurchaseOrderForm } from "./PurchaseOrderForm";

export const PO_STATUS_TONE: Record<string, StatusTone> = {
  draft: "neutral",
  pending: "warning",
  approved: "info",
  rejected: "danger",
  partially_received: "info",
  received: "success",
  cancelled: "danger",
};

// Kept for the detail view which imports these.
export const PO_STATUS_BADGE: Record<string, string> = {
  draft: "bg-secondary text-muted-foreground",
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  approved: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  rejected: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
  partially_received: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400",
  received: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  cancelled: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
};

export function poStatusLabel(s: string): string {
  return s === "partially_received" ? "Part received" : s.charAt(0).toUpperCase() + s.slice(1);
}

export function PurchaseOrderListView({
  orders,
  metrics,
  suppliers,
  items,
  canCreate,
}: {
  orders: PurchaseOrderRow[];
  metrics: QkPurchaseMetrics;
  suppliers: SupplierOption[];
  items: ItemOption[];
  canCreate: boolean;
}) {
  const totalValue = Object.values(metrics.poValueByStatus).reduce((a, b) => a + b, 0);

  const columns: Column<PurchaseOrderRow>[] = [
    {
      key: "poNo",
      header: "PO No.",
      render: (o) => (
        <span className="font-mono text-xs font-semibold text-foreground">
          {o.poNo}
          {o.fromPr ? <span className="ml-1.5 text-[10px] rounded-full bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400 px-1.5 py-0.5">PR</span> : null}
        </span>
      ),
    },
    { key: "supplierName", header: "Supplier", render: (o) => o.supplierName ?? "—" },
    { key: "status", header: "Status", render: (o) => <StatusBadge status={o.status} toneMap={PO_STATUS_TONE} label={poStatusLabel(o.status)} /> },
    { key: "grandTotal", header: "Value", align: "right", render: (o) => <span className="font-medium">{moneyInr(o.grandTotal)}</span> },
    { key: "expectedBy", header: "Expected", render: (o) => dateShort(o.expectedBy) },
    { key: "orderDate", header: "Ordered", render: (o) => dateShort(o.orderDate) },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={orders}
      getRowKey={(o) => o.id}
      getRowHref={(o) => `/dashboard/purchase/orders/${o.id}`}
      emptyText="No purchase orders yet."
    />
  );

  return (
    <div className="max-w-6xl">
      <PageHeader
        eyebrow="Engineering & Supply"
        eyebrowIcon={ShoppingBag}
        title="Purchase orders"
        subtitle="Raise POs, route for approval, and receive goods."
        actions={canCreate ? (
          <div className="flex items-center gap-2">
            <Link href="/dashboard/purchase/orders/import">
              <Button variant="outline"><Sparkles className="h-4 w-4 mr-1.5" /> Import</Button>
            </Link>
            <PurchaseOrderForm suppliers={suppliers} items={items} />
          </div>
        ) : undefined}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="PO value" value={moneyInr(Math.round(totalValue))} icon={IndianRupee} accent="emerald" />
        <StatCard label="Pending approval" value={metrics.pendingApprovalCount} icon={Clock} accent="amber" />
        <StatCard label="Total POs" value={orders.length} icon={ShoppingBag} accent="indigo" />
        <StatCard label="Received" value={orders.filter((o) => o.status === "received").length} icon={Truck} accent="sky" />
      </div>

      <AIInsightBanner
        moduleKey="purchase_orders"
        snapshot={{
          total: orders.length,
          pendingApprovalCount: metrics.pendingApprovalCount,
          rows: orders.slice(0, 10).map((o) => ({
            id: o.id,
            poNo: o.poNo,
            supplierName: o.supplierName,
            status: o.status,
            grandTotal: o.grandTotal,
            expectedBy: o.expectedBy,
          })),
        }}
      />

      <ViewTabs views={[{ id: "table", label: "Table", content: table }]} />
    </div>
  );
}

