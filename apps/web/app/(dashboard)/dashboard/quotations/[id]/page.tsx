import { TermsEditor } from "@/components/QuoteExtras";
import { DEFAULT_QUOTE_TERMS } from "@nimasu/qk-enquiry";
import { LineEditor } from "@/components/LineEditor";
import { ApproveButton } from "@/components/ApproveButton";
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
  const draft = data.quotation.status === "draft";
  return (
    <>
    <QuotationDetailView
      editor={draft && can(qkUser, "qk:quotation:update") ? <LineEditor kind="quote" id={id} initial={data.items.map((i) => ({ description: i.description, qty: i.qty, uom: i.uom ?? "", rate: i.rate, taxRate: i.taxRate, discountPct: "0", itemId: i.itemId, hsn: i.hsn }))} /> : undefined}
      quotation={data.quotation}
      items={data.items}
      party={data.party}
      profile={profile}
      tenantName={tenant.name}
      canUpdate={can(qkUser, "qk:quotation:update")}
    />
    {draft && can(qkUser, "qk:quotation:update") && <TermsEditor id={id} initial={data.quotation.terms || profile?.defaultTerms || DEFAULT_QUOTE_TERMS} />}
    {draft && (data.quotation.approvedAt ? <p className="mt-4 text-sm">Approved</p>
      : ["owner", "admin"].includes(String(qkUser.tenantRole)) ? <ApproveButton id={id} /> : <p className="mt-4 text-sm">Awaiting owner/admin approval</p>)}
    {data.quotation.meta && <p className="mt-4 text-sm text-muted-foreground print:hidden">Owner: {data.quotation.meta["owner"] || "—"} · Customer PO: {data.quotation.meta["poNumber"] || "—"} · Discount: {data.quotation.meta["discountPct"] || "0"}%</p>}
    </>
  );
}

