import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getEnquiry, listPartyOptions } from "@nimasu/qk-enquiry";
import { QuotationForm } from "@nimasu/qk-enquiry/ui";

export default async function Page({ searchParams }: { searchParams: Promise<{ enquiryId?: string }> }) {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:quotation:create"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to create quotations.</div>;

  const { enquiryId } = await searchParams;
  const [parties, enquiryData] = await Promise.all([
    listPartyOptions(tenant.id),
    enquiryId ? getEnquiry(tenant.id, enquiryId) : Promise.resolve(null),
  ]);

  return (
    <QuotationForm
      parties={parties.map((p) => ({ id: p.id, name: p.name }))}
      enquiryId={enquiryId ?? null}
      initialPartyId={enquiryData?.enquiry.partyId ?? null}
      initialLines={enquiryData?.items.map((it) => ({ description: it.description, qty: it.qty, uom: it.uom }))}
    />
  );
}

