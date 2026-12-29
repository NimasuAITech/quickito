import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getDispatch } from "@nimasu/qk-billing";
import { DispatchDetailView } from "@nimasu/qk-billing/ui";

export default async function DispatchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:dispatch:read")) {
    return <div className="text-sm text-muted-foreground">You don&apos;t have access to dispatches.</div>;
  }

  const data = await getDispatch(tenant.id, id);
  if (!data) notFound();

  return (
    <DispatchDetailView
      dispatch={data.dispatch as any}
      delivery={data.delivery ? { id: data.delivery.id, deliveryNo: data.delivery.deliveryNo, status: data.delivery.status } : null}
      party={data.party ? { name: data.party.name } : null}
      canUpdate={can(qkUser, "qk:dispatch:create")}
    />
  );
}
