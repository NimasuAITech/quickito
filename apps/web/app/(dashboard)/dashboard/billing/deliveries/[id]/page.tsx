import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getDelivery } from "@nimasu/qk-billing";
import { DeliveryDetailView } from "@nimasu/qk-billing/ui";

export default async function DeliveryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:dispatch:read")) {
    return <div className="text-sm text-muted-foreground">You don&apos;t have access to deliveries.</div>;
  }

  const data = await getDelivery(tenant.id, id);
  if (!data) notFound();

  return (
    <DeliveryDetailView
      delivery={data.delivery as any}
      party={data.party ? { name: data.party.name } : null}
      so={data.so ? { id: data.so.id, soNo: data.so.soNo } : null}
      invoice={data.invoice ? { id: data.invoice.id, invoiceNo: data.invoice.invoiceNo } : null}
      dispatches={data.dispatches as any[]}
      canUpdate={can(qkUser, "qk:dispatch:create")}
    />
  );
}
