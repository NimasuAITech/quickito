import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getDispatch, listDeliveries } from "@nimasu/qk-billing";
import { DispatchDetailView } from "@nimasu/qk-billing/ui";

export default async function DispatchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:dispatch:read")) {
    return <div className="text-sm text-muted-foreground">You don&apos;t have access to dispatches.</div>;
  }

  const [data, allDeliveries] = await Promise.all([
    getDispatch(tenant.id, id),
    listDeliveries(tenant.id),
  ]);
  if (!data) notFound();

  return (
    <DispatchDetailView
      dispatch={data.dispatch as any}
      deliveries={data.deliveries}
      allDeliveries={allDeliveries.map((d) => ({
        id: d.id,
        deliveryNo: d.deliveryNo,
        partyName: d.partyName,
        status: d.status,
      }))}
      party={data.party}
      canUpdate={can(qkUser, "qk:dispatch:create")}
    />
  );
}
