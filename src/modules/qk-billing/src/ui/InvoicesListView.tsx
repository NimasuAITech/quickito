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
  AIInsightBanner,
  CtaLink,
  StatusBadge,
  moneyInr,
  dateTiny,
  type Column,
  type StatusTone,
} from "@nimasu/qk-shared/ui-kit";
import { Receipt, IndianRupee, Clock, FileEdit, Truck, Plus } from "lucide-react";
import type { InvoiceRow, QkBillingMetrics } from "../index";

const STATUS_TONE: Record<string, StatusTone> = {
  draft: "neutral",
  finalised: "success",
  cancelled: "danger",
};

export function InvoicesListView({
  invoices,
  metrics,
  canCreate,
  extraActions,
}: {
  invoices: InvoiceRow[];
  metrics: QkBillingMetrics;
  canCreate: boolean;
  extraActions?: React.ReactNode;
}) {
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter((inv) =>
      [inv.invoiceNo, inv.partyName ?? "", inv.soNo ?? "", inv.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [invoices, filter]);

  const columns: Column<InvoiceRow>[] = [
    {
      key: "invoiceNo",
      header: "Invoice",
      render: (inv) => (
        <span className="font-mono text-xs font-semibold text-foreground">{inv.invoiceNo}</span>
      ),
    },
    { key: "partyName", header: "Customer", render: (inv) => inv.partyName ?? "—" },
    {
      key: "soNo",
      header: "Sales order",
      render: (inv) => <span className="font-mono text-xs text-muted-foreground">{inv.soNo ?? "—"}</span>,
    },
    { key: "invoiceDate", header: "Date", render: (inv) => dateTiny(inv.invoiceDate) },
    {
      key: "grandTotal",
      header: "Amount",
      align: "right",
      render: (inv) => <span className="font-medium tabular-nums">{moneyInr(inv.grandTotal)}</span>,
    },
    {
      key: "outstanding",
      header: "Outstanding",
      align: "right",
      render: (inv) => {
        if (inv.status === "cancelled") return <span className="text-muted-foreground">—</span>;
        const out = Math.max(0, Number(inv.grandTotal) - Number(inv.amountPaid));
        return (
          <span className={out > 0 ? "font-medium text-amber-600 dark:text-amber-400 tabular-nums" : "text-muted-foreground tabular-nums"}>
            {moneyInr(out)}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (inv) => <StatusBadge status={inv.status} toneMap={STATUS_TONE} />,
    },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={filtered}
      getRowKey={(inv) => inv.id}
      getRowHref={(inv) => `/dashboard/billing/invoices/${inv.id}`}
      emptyText={
        canCreate
          ? "No invoices yet. Create your first invoice from a sales order."
          : "No invoices yet."
      }
    />
  );

  return (
    <div className="max-w-7xl">
      <PageHeader
        eyebrow="Commercial · Billing"
        eyebrowIcon={Receipt}
        title="Invoices"
        subtitle="Generate GST-compliant tax invoices, edit drafts, and track customer receivables."
        actions={
          <div className="flex items-center gap-2">
            {extraActions}
            {canCreate && (
              <CtaLink href="/dashboard/billing/invoices/new" variant="primary" data-track="invoice:new">
                <Plus className="h-3.5 w-3.5" /> Invoice
              </CtaLink>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard label="Invoiced (finalised)" value={moneyInr(metrics.invoicedValue)} icon={IndianRupee} accent="emerald" />
        <StatCard label="Outstanding" value={moneyInr(metrics.outstandingValue)} icon={Clock} accent="amber" />
        <StatCard label="Drafts" value={metrics.draftCount} icon={FileEdit} accent="indigo" />
        <StatCard label="Dispatches" value={metrics.dispatchCount} icon={Truck} accent="sky" />
      </div>

      <AIInsightBanner
        moduleKey="invoices"
        snapshot={{
          total: invoices.length,
          draftCount: metrics.draftCount,
          outstandingValue: metrics.outstandingValue,
          rows: invoices.slice(0, 10).map((i) => ({
            id: i.id,
            invoiceNo: i.invoiceNo,
            customer: i.partyName,
            status: i.status,
            grandTotal: i.grandTotal,
            dueDate: i.dueDate,
          })),
        }}
      />

      <ViewTabs
        filterPlaceholder="Filter invoices..."
        onFilterChange={setFilter}
        views={[
          { id: "table", label: "Table", content: table },
          { id: "timeline", label: "Timeline", content: <TimelineGrid rows={toTimelineItems(filtered, "/dashboard/billing/invoices")} /> },
        ]}
      />
    </div>
  );
}
