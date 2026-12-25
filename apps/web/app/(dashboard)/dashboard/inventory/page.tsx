import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import {
  listStockBalances,
  getInventoryMetrics,
  listWarehouseOptions,
  listItemOptions,
  listMovementReasons,
} from "@nimasu/qk-inventory";
import { StockDashboardView } from "@nimasu/qk-inventory/ui";

export default async function Page({ searchParams }: { searchParams: Promise<{ warehouse?: string }> }) {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:inventory:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to inventory.</div>;

  const { warehouse } = await searchParams;
  const warehouseId = warehouse ?? null;
  const [balances, metrics, warehouses, items, reasons] = await Promise.all([
    listStockBalances(tenant.id, warehouseId ? { warehouseId } : undefined),
    getInventoryMetrics(tenant.id),
    listWarehouseOptions(tenant.id),
    listItemOptions(tenant.id),
    listMovementReasons(tenant.id),
  ]);

  return (
    <StockDashboardView
      balances={balances}
      metrics={metrics}
      warehouses={warehouses}
      items={items}
      reasons={reasons}
      selectedWarehouseId={warehouseId}
      canAdjust={can(qkUser, "qk:inventory:adjust")}
      canTransfer={can(qkUser, "qk:inventory:transfer")}
    />
  );
}

