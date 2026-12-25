import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listPurchaseOrders } from "@nimasu/qk-purchase";
import { ApprovalInboxView } from "@nimasu/qk-purchase/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:purchase:approve"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to PO approvals.</div>;

  const orders = await listPurchaseOrders(tenant.id, { status: "pending" });

  return <ApprovalInboxView orders={orders} />;
}

