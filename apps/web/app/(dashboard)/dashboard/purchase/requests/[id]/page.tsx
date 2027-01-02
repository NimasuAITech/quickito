import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getPurchaseRequest, listSupplierOptions } from "@nimasu/qk-purchase";
import { PurchaseRequestDetailView } from "@nimasu/qk-purchase/ui";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:purchase:read")) {
    return (
      <div className="max-w-2xl text-sm text-muted-foreground">
        You don&apos;t have access to purchase requests.
      </div>
    );
  }

  const [data, suppliers] = await Promise.all([
    getPurchaseRequest(tenant.id, id),
    listSupplierOptions(tenant.id),
  ]);
  if (!data) notFound();

  return (
    <PurchaseRequestDetailView
      pr={data.pr}
      items={data.items}
      suppliers={suppliers}
      canCreatePo={can(qkUser, "qk:purchase:create")}
    />
  );
}
