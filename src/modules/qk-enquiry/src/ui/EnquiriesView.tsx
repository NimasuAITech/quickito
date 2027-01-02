"use client";

import { StatCard, Button } from "@nimasu/ui";
import { PageHeader, DataTable, ViewTabs, TimelineGrid, toTimelineItems, AIInsightBanner, useAiGatewayEnabled, type Column } from "@nimasu/qk-shared/ui-kit";
import { ClipboardList, TrendingUp, Clock, FileText, Users, Sparkles } from "lucide-react";
import Link from "next/link";
import type { QkEnquiryMetrics } from "../index";
import { EnquiryForm, type PartyOption } from "./EnquiryForm";
import { EnquiryKanban } from "./EnquiryKanban";

const STATUS_STYLES: Record<string, string> = {
  new: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  in_progress: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  quoted: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400",
  won: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  lost: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
};

export interface EnquiryRow {
  id: string;
  enquiryNo: string;
  subject: string;
  status: string;
  expectedValue: string | null;
  nextFollowUpAt: Date | string | null;
  partyName: string | null;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[status] ?? ""}`}>
      {status.replace("_", " ")}
    </span>
  );
}

export function EnquiriesView({
  enquiries,
  metrics,
  parties = [],
  canCreate = false,
  canUpdate = false,
}: {
  enquiries: EnquiryRow[];
  metrics: QkEnquiryMetrics;
  parties?: PartyOption[];
  canCreate?: boolean;
  canUpdate?: boolean;
}) {
  const aiEnabled = useAiGatewayEnabled();
  const columns: Column<EnquiryRow>[] = [
    {
      key: "enquiryNo",
      header: "Inquiry",
      render: (e) => <span className="font-mono text-xs font-semibold text-foreground">{e.enquiryNo}</span>,
    },
    { key: "partyName", header: "Customer", render: (e) => e.partyName ?? "—" },
    { key: "subject", header: "Requirement", render: (e) => <span className="text-foreground">{e.subject}</span> },
    {
      key: "nextFollowUpAt",
      header: "Due date",
      render: (e) =>
        e.nextFollowUpAt
          ? new Date(e.nextFollowUpAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
          : "—",
    },
    {
      key: "expectedValue",
      header: "Value",
      align: "right",
      render: (e) => (e.expectedValue ? `₹${Number(e.expectedValue).toLocaleString("en-IN")}` : "—"),
    },
    { key: "status", header: "Status", render: (e) => <StatusBadge status={e.status} /> },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={enquiries}
      getRowKey={(e) => e.id}
      getRowHref={(e) => `/dashboard/enquiries/${e.id}`}
      emptyText="No inquiries yet."
    />
  );

  return (
    <div className="max-w-7xl">
      <PageHeader
        eyebrow="Commercial"
        eyebrowIcon={Users}
        title="Sales inquiries"
        subtitle="Qualify incoming demand, technical feasibility, and commercial fit."
        actions={canCreate ? (
          <div className="flex items-center gap-2">
            {aiEnabled && (
              <Link href="/dashboard/enquiries/import">
                <Button variant="outline" data-track="enquiry:import"><Sparkles className="h-4 w-4 mr-1.5" /> Import</Button>
              </Link>
            )}
            <EnquiryForm parties={parties} />
          </div>
        ) : undefined}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Total inquiries" value={metrics.total} icon={ClipboardList} accent="sky" />
        <StatCard label="Quotations" value={metrics.quotationCount} icon={FileText} accent="indigo" />
        <StatCard label="Conversion" value={`${metrics.conversionRate}%`} icon={TrendingUp} accent="emerald" description="Won / total" />
        <StatCard label="Overdue follow-ups" value={metrics.followupBuckets.overdue} icon={Clock} accent="amber" />
      </div>

      <AIInsightBanner
        moduleKey="enquiries"
        snapshot={{
          total: metrics.total,
          overdueFollowups: metrics.followupBuckets.overdue,
          rows: enquiries.slice(0, 10).map((e) => ({
            id: e.id,
            enquiryNo: e.enquiryNo,
            customer: e.partyName,
            status: e.status,
            nextFollowUpAt: e.nextFollowUpAt,
          })),
        }}
      />

      <ViewTabs
        views={[
          { id: "table", label: "Table", content: table },
          { id: "board", label: "Board", content: <div className="p-3"><EnquiryKanban enquiries={enquiries} canUpdate={canUpdate} /></div> },
          { id: "timeline", label: "Timeline", content: <TimelineGrid rows={toTimelineItems(enquiries, "/dashboard/enquiries")} /> },
        ]}
      />

      <div className="mt-4 flex gap-4">
        <Link href="/dashboard/quotations" className="text-sm text-primary hover:underline">View quotations →</Link>
        <Link href="/dashboard/followups" className="text-sm text-primary hover:underline">Follow-up inbox →</Link>
      </div>
    </div>
  );
}

