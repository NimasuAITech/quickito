import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can, getCompanyProfile } from "@nimasu/qk-shared";
import { getQuotation } from "@nimasu/qk-enquiry";
import { QuotationDetailView } from "@nimasu/qk-enquiry/ui";
import { notFound } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:quotation:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to quotations.</div>;
  const [data, profile] = await Promise.all([getQuotation(tenant.id, id), getCompanyProfile(tenant.id)]);
  if (!data) notFound();
  return (
    <QuotationDetailView
      quotation={data.quotation}
      items={data.items}
      party={data.party}
      profile={profile}
      tenantName={tenant.name}
      canUpdate={can(qkUser, "qk:quotation:update")}
    />
  );
}

