import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can, getCompanyProfile } from "@nimasu/qk-shared";
import { getSalesOrder } from "@nimasu/qk-sales";
import { SalesOrderDetailView } from "@nimasu/qk-sales/ui";
import { notFound } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:sales-order:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to sales orders.</div>;

  const [data, profile] = await Promise.all([getSalesOrder(tenant.id, id), getCompanyProfile(tenant.id)]);
  if (!data) notFound();

  return (
    <SalesOrderDetailView
      so={data.so}
      items={data.items}
      party={data.party}
      fulfillments={data.fulfillments}
      profile={profile}
      tenantName={tenant.name}
      canUpdate={can(qkUser, "qk:sales-order:update")}
      canFulfill={can(qkUser, "qk:sales-order:fulfill")}
    />
  );
}

