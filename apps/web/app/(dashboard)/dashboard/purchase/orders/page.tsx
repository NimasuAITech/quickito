import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listPurchaseOrders, getPurchaseMetrics, listSupplierOptions, listItemOptions } from "@nimasu/qk-purchase";
import { PurchaseOrderListView } from "@nimasu/qk-purchase/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:purchase:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to purchasing.</div>;

  const [orders, metrics, suppliers, items] = await Promise.all([
    listPurchaseOrders(tenant.id),
    getPurchaseMetrics(tenant.id),
    listSupplierOptions(tenant.id),
    listItemOptions(tenant.id),
  ]);

  return (
    <PurchaseOrderListView
      orders={orders}
      metrics={metrics}
      suppliers={suppliers}
      items={items}
      canCreate={can(qkUser, "qk:purchase:create")}
    />
  );
}

