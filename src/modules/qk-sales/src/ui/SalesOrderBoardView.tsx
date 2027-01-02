"use client";

import Link from "next/link";
import { StatCard } from "@nimasu/ui";
import {
  PageHeader,
  DataTable,
  ViewTabs,
  TimelineGrid,
  toTimelineItems,
  AIInsightBanner,
  CtaLink,
  StatusBadge,
  moneyInr,
  dateTiny,
  type Column,
  type StatusTone,
} from "@nimasu/qk-shared/ui-kit";
import { ShoppingCart, IndianRupee, PackageOpen, Users, Plus } from "lucide-react";
import type { SalesOrderRow, QkSalesMetrics, PartyOption, ItemOption, AcceptedQuotationOption } from "../index";
import { ConvertFromQuotationDialog } from "./ConvertFromQuotationDialog";

const STAGES: { key: string; label: string }[] = [
  { key: "draft", label: "Draft" },
  { key: "confirmed", label: "Confirmed" },
  { key: "in_production", label: "In Production" },
  { key: "ready", label: "Ready" },
  { key: "dispatched", label: "Dispatched" },
  { key: "closed", label: "Closed" },
];

const STATUS_TONE: Record<string, StatusTone> = {
  draft: "neutral",
  confirmed: "info",
  in_production: "info",
  ready: "warning",
  dispatched: "info",
  closed: "success",
  cancelled: "danger",
};

export function SalesOrderBoardView({
  orders,
  metrics,
  customers,
  items,
  convertibleQuotations,
  canCreate,
}: {
  orders: SalesOrderRow[];
  metrics: QkSalesMetrics;
  customers: PartyOption[];
  items: ItemOption[];
  convertibleQuotations: AcceptedQuotationOption[];
  canCreate: boolean;
}) {
  const byStage = (key: string) => orders.filter((o) => o.status === key);

  const columns: Column<SalesOrderRow>[] = [
    {
      key: "soNo",
      header: "Order",
      render: (o) => (
        <span className="font-mono text-xs font-semibold text-foreground">
          {o.soNo}
          {o.fromQuotation ? <span className="ml-1.5 text-[10px] rounded-full bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400 px-1.5 py-0.5">QT</span> : null}
        </span>
      ),
    },
    { key: "partyName", header: "Customer", render: (o) => o.partyName ?? "—" },
    { key: "status", header: "Status", render: (o) => <StatusBadge status={o.status} toneMap={STATUS_TONE} label={o.status.replace(/_/g, " ")} /> },
    { key: "itemCount", header: "Items", align: "right", render: (o) => o.itemCount },
    { key: "expectedDispatchAt", header: "Dispatch", render: (o) => dateTiny(o.expectedDispatchAt) },
    { key: "grandTotal", header: "Value", align: "right", render: (o) => <span className="font-medium">{moneyInr(o.grandTotal)}</span> },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={orders}
      getRowKey={(o) => o.id}
      getRowHref={(o) => `/dashboard/sales-orders/${o.id}`}
      emptyText="No sales orders yet."
    />
  );

  const board = (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3 p-3">
      {STAGES.map((stage) => {
        const col = byStage(stage.key);
        return (
          <div key={stage.key} className="rounded-xl border border-border bg-muted/30 p-3 min-h-[120px]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{stage.label}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{col.length}</span>
            </div>
            <div className="space-y-2">
              {col.map((o) => (
                <Link key={o.id} href={`/dashboard/sales-orders/${o.id}`} className="block rounded-lg border border-border bg-card p-2.5 hover:shadow-soft transition-shadow">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs">{o.soNo}</span>
                    {o.fromQuotation && <span className="text-[10px] rounded-full bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400 px-1.5 py-0.5">QT</span>}
                  </div>
                  <div className="text-sm mt-1 truncate">{o.partyName ?? "—"}</div>
                  <div className="text-xs text-muted-foreground mt-1 tabular-nums">{moneyInr(o.grandTotal)} · {o.itemCount} items</div>
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="max-w-[90rem]">
      <PageHeader
        eyebrow="Commercial"
        eyebrowIcon={ShoppingCart}
        title="Sales orders"
        subtitle="Track orders through fulfillment, from confirmation to dispatch."
        actions={
          canCreate ? (
            <div className="flex items-center gap-2">
              <ConvertFromQuotationDialog quotations={convertibleQuotations} />
              <CtaLink href="/dashboard/sales-orders/new" variant="primary" data-track="sales-order:new">
                <Plus className="h-3.5 w-3.5" /> Sales order
              </CtaLink>
            </div>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Order value" value={moneyInr(metrics.totalOrderValue)} icon={IndianRupee} accent="emerald" description="Excludes cancelled" />
        <StatCard label="Open orders" value={metrics.openOrders} icon={PackageOpen} accent="sky" />
        <StatCard label="Total orders" value={orders.length} icon={ShoppingCart} accent="indigo" />
        <StatCard label="Top customer" value={metrics.topCustomers[0]?.name ?? "—"} icon={Users} accent="amber" {...(metrics.topCustomers[0] ? { description: moneyInr(metrics.topCustomers[0].value) } : {})} />
      </div>

      <AIInsightBanner
        moduleKey="sales_orders"
        snapshot={{
          total: orders.length,
          openOrders: metrics.openOrders,
          rows: orders.slice(0, 10).map((o) => ({
            id: o.id,
            soNo: o.soNo,
            customer: o.partyName,
            status: o.status,
            grandTotal: o.grandTotal,
            expectedDispatchAt: o.expectedDispatchAt,
          })),
        }}
      />

      <ViewTabs
        views={[
          { id: "table", label: "Table", content: table },
          { id: "board", label: "Board", content: board },
          { id: "timeline", label: "Timeline", content: <TimelineGrid rows={toTimelineItems(orders, "/dashboard/sales-orders")} /> },
        ]}
      />
    </div>
  );
}

