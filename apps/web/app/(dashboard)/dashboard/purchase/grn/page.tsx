import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listGrns, listReceivablePurchaseOrders, listWarehouseOptions } from "@nimasu/qk-purchase";
import { GrnListView } from "@nimasu/qk-purchase/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:purchase:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to purchasing.</div>;

  const [grns, receivablePos, warehouses] = await Promise.all([
    listGrns(tenant.id),
    listReceivablePurchaseOrders(tenant.id),
    listWarehouseOptions(tenant.id),
  ]);

  return (
    <GrnListView
      grns={grns}
      receivablePos={receivablePos}
      warehouses={warehouses}
      canReceive={can(qkUser, "qk:purchase:receive")}
    />
  );
}

