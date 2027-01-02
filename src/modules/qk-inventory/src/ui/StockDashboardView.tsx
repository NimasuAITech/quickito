"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { StatCard } from "@nimasu/ui";
import { PageHeader, DataTable, ViewTabs, AIInsightBanner, moneyInr, type Column } from "@nimasu/qk-shared/ui-kit";
import { Boxes, IndianRupee, AlertTriangle, Package } from "lucide-react";
import type { StockBalanceRow, WarehouseOption, ItemOption, ReasonOption, QkInventoryMetrics } from "../index";
import { StockAdjustForm } from "./StockAdjustForm";
import { StockTransferForm } from "./StockTransferForm";
import { StockItemWizard } from "./StockItemWizard";
import { StockImportSheet } from "./StockImportSheet";

export function StockDashboardView({
  balances,
  metrics,
  warehouses,
  items,
  reasons,
  selectedWarehouseId,
  canAdjust,
  canTransfer,
}: {
  balances: StockBalanceRow[];
  metrics: QkInventoryMetrics;
  warehouses: WarehouseOption[];
  items: ItemOption[];
  reasons: ReasonOption[];
  selectedWarehouseId: string | null;
  canAdjust: boolean;
  canTransfer: boolean;
}) {
  const router = useRouter();
  const [warehouseId, setWarehouseId] = useState(selectedWarehouseId ?? "");

  function onWarehouseChange(id: string) {
    setWarehouseId(id);
    router.push(id ? `/dashboard/inventory?warehouse=${id}` : "/dashboard/inventory");
  }

  const columns: Column<StockBalanceRow>[] = [
    {
      key: "itemName",
      header: "Item",
      render: (b) => (
        <span><span className="font-mono text-xs text-muted-foreground">{b.itemCode}</span> {b.itemName}</span>
      ),
    },
    { key: "warehouseName", header: "Warehouse" },
    { key: "availableQty", header: "Available", align: "right", render: (b) => <span className="font-medium tabular-nums">{Number(b.availableQty)}</span> },
    { key: "reservedQty", header: "Reserved", align: "right", render: (b) => <span className="tabular-nums text-muted-foreground">{Number(b.reservedQty)}</span> },
    { key: "reorderLevel", header: "Reorder", align: "right", render: (b) => (b.reorderLevel ? Number(b.reorderLevel) : "—") },
    {
      key: "belowReorder",
      header: "",
      align: "right",
      render: (b) =>
        b.belowReorder ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400 px-2 py-0.5 text-xs font-medium">
            <AlertTriangle className="h-3 w-3" /> Low
          </span>
        ) : null,
    },
  ];

  const table = (
    <DataTable
      columns={columns}
      rows={balances}
      getRowKey={(b) => `${b.itemId}-${b.warehouseId}`}
      getRowHref={(b) => `/dashboard/inventory/${b.itemId}`}
      emptyText="No stock yet. Post an opening movement or receive goods."
    />
  );

  const warehousePicker = (
    <select
      value={warehouseId}
      onChange={(e) => onWarehouseChange(e.target.value)}
      className="h-8 rounded-md border border-border bg-muted/40 text-foreground px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring/40"
    >
      <option value="">All warehouses</option>
      {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
    </select>
  );

  return (
    <div className="max-w-7xl">
      <PageHeader
        eyebrow="Production & Control"
        eyebrowIcon={Boxes}
        title="Inventory"
        subtitle="Real-time stock levels across warehouses."
        actions={
          <div className="flex items-center gap-2">
            {canAdjust && <StockImportSheet warehouses={warehouses} />}
            {canAdjust && <StockItemWizard warehouses={warehouses} />}
            {canAdjust && <StockAdjustForm warehouses={warehouses} items={items} reasons={reasons} />}
            {canTransfer && <StockTransferForm warehouses={warehouses} items={items} reasons={reasons} />}
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Stock value" value={moneyInr(metrics.stockValue)} icon={IndianRupee} accent="emerald" />
        <StatCard label="SKUs in stock" value={metrics.totalSkusInStock} icon={Package} accent="sky" />
        <StatCard label="Below reorder" value={metrics.belowReorderCount} icon={AlertTriangle} accent="amber" description="Items under reorder level" />
        <StatCard label="Top mover" value={metrics.topMovers[0]?.itemName ?? "—"} icon={Boxes} accent="indigo" description="Last 30 days" />
      </div>

      <AIInsightBanner
        moduleKey="inventory"
        snapshot={{
          totalSkus: metrics.totalSkusInStock,
          belowReorderCount: metrics.belowReorderCount,
          rows: balances.slice(0, 10).map((b) => ({
            itemId: b.itemId,
            itemCode: b.itemCode,
            itemName: b.itemName,
            availableQty: b.availableQty,
            reorderLevel: b.reorderLevel,
            belowReorder: b.belowReorder,
          })),
        }}
        fallbackHref="/dashboard/inventory/movements"
      />

      <ViewTabs
        views={[{ id: "table", label: "Table", content: table }]}
        toolbarExtra={warehousePicker}
      />

      <div className="mt-4">
        <Link href="/dashboard/inventory/movements" className="text-sm text-primary hover:underline">View movement log →</Link>
      </div>
    </div>
  );
}

