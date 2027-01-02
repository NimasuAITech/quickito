import ListPage from "../page";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can, getCompanyProfile } from "@nimasu/qk-shared";
import { listPartyOptions, listEnquiries, DEFAULT_QUOTE_TERMS } from "@nimasu/qk-enquiry";
import { DocWizard } from "@/components/DocWizard";

export default async function Page({ searchParams }: { searchParams: Promise<{ enquiryId?: string }> }) {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:quotation:create"))
    return <div className="text-sm text-muted-foreground">You don&apos;t have access to create quotations.</div>;
  const { enquiryId } = await searchParams;
  const [parties, enquiries, profile] = await Promise.all([
    listPartyOptions(tenant.id),
    listEnquiries(tenant.id),
    getCompanyProfile(tenant.id),
  ]);
  return (
    <>
    <ListPage {...({ searchParams: Promise.resolve({}) } as any)} />
      <DocWizard kind="quote" parties={parties.map((p) => ({ id: p.id, label: p.name }))}
      sources={enquiries.map((e) => ({ id: e.id, label: `${e.enquiryNo} · ${e.subject}` }))}
      initial={{ date: new Date().toISOString().slice(0, 10), terms: profile?.defaultTerms || DEFAULT_QUOTE_TERMS, sourceId: enquiryId ?? "" }} />
    </>
  );
}
