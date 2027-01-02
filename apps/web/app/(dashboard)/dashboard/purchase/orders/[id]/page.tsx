import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can, getCompanyProfile } from "@nimasu/qk-shared";
import { getPurchaseOrder } from "@nimasu/qk-purchase";
import { PurchaseOrderDetailView } from "@nimasu/qk-purchase/ui";
import { notFound } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const { tenantUser, qkUser } = await requireSession();
  if (!can(qkUser, "qk:purchase:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to purchasing.</div>;

  const [data, profile] = await Promise.all([getPurchaseOrder(tenant.id, id), getCompanyProfile(tenant.id)]);
  if (!data) notFound();

  const isOwnerOrAdmin = tenantUser.tenantRole === "owner" || tenantUser.tenantRole === "admin";

  return (
    <PurchaseOrderDetailView
      po={data.po}
      items={data.items}
      supplier={data.supplier}
      approvals={data.approvals}
      profile={profile}
      tenantName={tenant.name}
      canApprove={isOwnerOrAdmin || can(qkUser, "qk:purchase:approve")}
      canSubmit={can(qkUser, "qk:purchase:update")}
    />
  );
}

