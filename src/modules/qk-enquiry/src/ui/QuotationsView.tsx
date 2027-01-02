"use client";

import { Button } from "@nimasu/ui";
import {
  PageHeader,
  DataTable,
  ViewTabs,
  TimelineGrid,
  toTimelineItems,
  AIInsightBanner,
  CtaLink,
  useAiGatewayEnabled,
  StatusBadge,
  moneyInr,
  dateShort,
  type Column,
  type StatusTone,
} from "@nimasu/qk-shared/ui-kit";
import { FileText, Plus, Sparkles } from "lucide-react";
import Link from "next/link";

const STATUS_TONE: Record<string, StatusTone> = {
  draft: "neutral",
  sent: "info",
  accepted: "success",
  rejected: "danger",
  expired: "warning",
};

export interface QuotationRow {
  id: string;
  quotationNo: string;
  version: number;
  status: string;
  validTill: Date | string | null;
  grandTotal: string;
  partyName: string | null;
}

export function QuotationsView({ quotations, canCreate = false }: { quotations: QuotationRow[]; canCreate?: boolean }) {
  const aiEnabled = useAiGatewayEnabled();
  const columns: Column<QuotationRow>[] = [
    {
      key: "quotationNo",
      header: "Quote",
      render: (q) => (
        <span className="font-mono text-xs font-semibold text-foreground">
          {q.quotationNo}{q.version > 1 ? ` v${q.version}` : ""}
        </span>
      ),
    },
    { key: "partyName", header: "Customer", render: (q) => q.partyName ?? "—" },
    { key: "status", header: "Status", render: (q) => <StatusBadge status={q.status} toneMap={STATUS_TONE} /> },
    { key: "validTill", header: "Valid till", render: (q) => dateShort(q.validTill) },
    { key: "grandTotal", header: "Total", align: "right", render: (q) => <span className="font-medium">{moneyInr(q.grandTotal)}</span> },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={quotations}
      getRowKey={(q) => q.id}
      getRowHref={(q) => `/dashboard/quotations/${q.id}`}
      emptyText="No quotations yet."
    />
  );

  return (
    <div className="max-w-7xl">
      <PageHeader
        eyebrow="Commercial"
        eyebrowIcon={FileText}
        title="Quotations"
        subtitle="Professional quotes with tax breakup and PDF export."
        actions={
          canCreate ? (
            <div className="flex items-center gap-2">
              {aiEnabled && (
                <CtaLink href="/dashboard/quotations/import" variant="secondary" data-track="quotation:import">
                  <Sparkles className="h-3.5 w-3.5" /> Import
                </CtaLink>
              )}
              <CtaLink href="/dashboard/quotations/new" variant="primary" data-track="quotation:new">
                <Plus className="h-3.5 w-3.5" /> Quotation
              </CtaLink>
            </div>
          ) : undefined
        }
      />
      <AIInsightBanner
        moduleKey="quotations"
        snapshot={{
          total: quotations.length,
          rows: quotations.slice(0, 10).map((q) => ({
            id: q.id,
            quotationNo: q.quotationNo,
            customer: q.partyName,
            status: q.status,
            grandTotal: q.grandTotal,
            validTill: q.validTill,
          })),
        }}
      />

      <ViewTabs
        views={[
          { id: "table", label: "Table", content: table },
          { id: "timeline", label: "Timeline", content: <TimelineGrid rows={toTimelineItems(quotations, "/dashboard/quotations")} /> },
        ]}
      />
    </div>
  );
}

