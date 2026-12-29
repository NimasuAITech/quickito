import { LineEditor } from "@/components/LineEditor";
import { listEnquiries } from "@nimasu/qk-enquiry";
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

  const enquiries = can(qkUser, "qk:enquiry:read") ? await listEnquiries(tenant.id) : [];

  return (
    <>
    <SalesOrderDetailView
      editor={data.so.status === "draft" && can(qkUser, "qk:sales-order:update") ? <LineEditor kind="so" id={id}
        enquiries={enquiries.map((e) => ({ id: e.id, label: `${e.enquiryNo} · ${e.partyName ?? ""} · ${e.subject}` }))}
        initial={data.items.map((i) => ({ description: i.description, qty: i.qty, uom: i.uom ?? "", itemId: i.itemId, hsn: i.hsn, rate: i.listRate ?? i.rate, taxRate: i.taxRate, discountPct: i.discountPct }))} /> : undefined}
      so={data.so}
      items={data.items}
      party={data.party}
      fulfillments={data.fulfillments}
      profile={profile}
      tenantName={tenant.name}
      canUpdate={can(qkUser, "qk:sales-order:update")}
      canFulfill={can(qkUser, "qk:sales-order:fulfill")}
    />
    {data.so.meta && <p className="mt-4 text-sm text-muted-foreground print:hidden">Owner: {data.so.meta["owner"] || "—"} · Customer PO: {data.so.meta["poNumber"] || "—"} · Discount: {data.so.meta["discountPct"] || "0"}%</p>}
    </>
  );
}

