import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listPurchaseRequests, getPurchaseMetrics, listItemOptions } from "@nimasu/qk-purchase";
import { PurchaseRequestListView } from "@nimasu/qk-purchase/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:purchase:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to purchasing.</div>;

  const [requests, metrics, items] = await Promise.all([
    listPurchaseRequests(tenant.id),
    getPurchaseMetrics(tenant.id),
    listItemOptions(tenant.id),
  ]);

  return (
    <PurchaseRequestListView
      requests={requests}
      metrics={metrics}
      items={items}
      canCreate={can(qkUser, "qk:purchase:create")}
    />
  );
}

