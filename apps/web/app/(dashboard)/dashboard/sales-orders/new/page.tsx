import ListPage from "../page";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can, getCompanyProfile } from "@nimasu/qk-shared";
import { listCustomerOptions, listConvertibleQuotations } from "@nimasu/qk-sales";
import { DocWizard } from "@/components/DocWizard";

export default async function Page({ searchParams }: { searchParams: Promise<{ quotationId?: string }> }) {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:sales-order:create"))
    return <div className="text-sm text-muted-foreground">You don&apos;t have access to create sales orders.</div>;
  const { quotationId } = await searchParams;
  const [customers, quotes, profile] = await Promise.all([
    listCustomerOptions(tenant.id),
    listConvertibleQuotations(tenant.id),
    getCompanyProfile(tenant.id),
  ]);
  return (
    <>
    <ListPage {...({ searchParams: Promise.resolve({}) } as any)} />
      <DocWizard kind="so" parties={customers.map((c) => ({ id: c.id, label: c.name }))}
      sources={quotes.map((q) => ({ id: q.id, label: `${q.quotationNo} · Rev ${q.version} · ${q.partyName ?? ""}` }))}
      initial={{ date: new Date().toISOString().slice(0, 10), terms: profile?.defaultTerms ?? "", sourceId: quotationId ?? "" }} />
    </>
  );
}
