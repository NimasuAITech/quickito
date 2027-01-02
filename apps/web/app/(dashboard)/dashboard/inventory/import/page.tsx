import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listWarehouseOptions } from "@nimasu/qk-inventory";
import { StockImportSheet } from "@nimasu/qk-inventory/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:inventory:adjust")) {
    return (
      <div className="max-w-2xl text-sm text-muted-foreground">
        You don&apos;t have access to import stock items.
      </div>
    );
  }

  const warehouses = await listWarehouseOptions(tenant.id);
  return <StockImportSheet warehouses={warehouses} defaultOpen onCloseHref="/dashboard/inventory" />;
}
