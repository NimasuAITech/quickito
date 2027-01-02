"use client";

import { StatCard, Button } from "@nimasu/ui";
import { PageHeader, DataTable, ViewTabs, AIInsightBanner, StatusBadge, moneyInr, type Column, type StatusTone } from "@nimasu/qk-shared/ui-kit";
import { Layers, CheckCircle2, FileEdit, IndianRupee, Sparkles } from "lucide-react";
import Link from "next/link";
import type { BomRow, QkBomMetrics, ItemOption, ProcessOption } from "../index";
import { BomForm } from "./BomForm";

const STATUS_TONE: Record<string, StatusTone> = {
  draft: "neutral",
  published: "success",
  archived: "warning",
};

export function BomListView({
  boms,
  metrics,
  items,
  processes,
  canCreate,
}: {
  boms: BomRow[];
  metrics: QkBomMetrics;
  items: ItemOption[];
  processes: ProcessOption[];
  canCreate: boolean;
}) {
  const columns: Column<BomRow>[] = [
    {
      key: "bomNo",
      header: "BoM No.",
      render: (b) => <span className="font-mono text-xs font-semibold text-foreground">{b.bomNo}<span className="text-muted-foreground"> v{b.version}</span></span>,
    },
    { key: "itemName", header: "Finished good", render: (b) => <span><span className="font-mono text-xs text-muted-foreground">{b.itemCode}</span> {b.itemName}</span> },
    { key: "processName", header: "Process", render: (b) => b.processName ?? "—" },
    { key: "componentCount", header: "Components", align: "right", render: (b) => b.componentCount },
    { key: "outputQty", header: "Output", align: "right", render: (b) => Number(b.outputQty) },
    { key: "status", header: "Status", render: (b) => <StatusBadge status={b.status} toneMap={STATUS_TONE} /> },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={boms}
      getRowKey={(b) => b.id}
      getRowHref={(b) => `/dashboard/bom/${b.id}`}
      emptyText="No BoMs yet. Create one to define how a product is built."
    />
  );

  return (
    <div className="max-w-7xl">
      <PageHeader
        eyebrow="Engineering & Supply"
        eyebrowIcon={Layers}
        title="Bills of material"
        subtitle="Process-linked, versioned BoMs with live cost roll-up."
        actions={canCreate ? (
          <div className="flex items-center gap-2">
            <Link href="/dashboard/bom/import">
              <Button variant="outline" data-track="bom:import"><Sparkles className="h-4 w-4 mr-1.5" /> Import</Button>
            </Link>
            <BomForm items={items} processes={processes} />
          </div>
        ) : undefined}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Total BoMs" value={metrics.totalBoms} icon={Layers} accent="indigo" />
        <StatCard label="Published" value={metrics.publishedBoms} icon={CheckCircle2} accent="emerald" />
        <StatCard label="Drafts" value={metrics.draftBoms} icon={FileEdit} accent="sky" />
        <StatCard label="Published cost" value={moneyInr(metrics.publishedRolledCost)} icon={IndianRupee} accent="amber" description={`Avg ${metrics.avgComponentCount} components`} />
      </div>

      <AIInsightBanner
        moduleKey="bom"
        snapshot={{
          total: metrics.totalBoms,
          drafts: metrics.draftBoms,
          rows: boms.slice(0, 10).map((b) => ({
            id: b.id,
            bomNo: b.bomNo,
            itemName: b.itemName,
            status: b.status,
            componentCount: b.componentCount,
          })),
        }}
      />

      <ViewTabs views={[{ id: "table", label: "Table", content: table }]} />
    </div>
  );
}

