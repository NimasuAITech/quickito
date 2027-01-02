import ListPage from "../page";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can, getCompanyProfile } from "@nimasu/qk-shared";
import { listBillableSalesOrders } from "@nimasu/qk-billing";
import { listCustomerOptions } from "@nimasu/qk-sales";
import { DocWizard } from "@/components/DocWizard";

export default async function NewInvoicePage() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:invoice:create"))
    return <div className="text-sm text-muted-foreground">You don&apos;t have access to create invoices.</div>;
  const [customers, orders, profile] = await Promise.all([
    listCustomerOptions(tenant.id),
    listBillableSalesOrders(tenant.id),
    getCompanyProfile(tenant.id),
  ]);
  const seller = process.env["SELLER_STATE_CODE"] ?? "";
  return (
    <>
    <ListPage {...({ searchParams: Promise.resolve({}) } as any)} />
      <DocWizard kind="inv" parties={customers.map((c) => ({ id: c.id, label: c.name }))}
      sources={orders.map((o) => ({ id: o.id, label: `${o.soNo} · ${o.partyName ?? ""}` }))}
      initial={{ date: new Date().toISOString().slice(0, 10), seller, supply: seller, terms: profile?.defaultTerms ?? "" }} />
    </>
  );
}
