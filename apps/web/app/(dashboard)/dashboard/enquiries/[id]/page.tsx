import { LineEditor } from "@/components/LineEditor";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getEnquiry, listPartyOptions } from "@nimasu/qk-enquiry";
import { EnquiryDetailView } from "@nimasu/qk-enquiry/ui";
import { notFound } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:enquiry:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to enquiries.</div>;

  const [data, parties] = await Promise.all([getEnquiry(tenant.id, id), listPartyOptions(tenant.id)]);
  if (!data) notFound();

  const partyName = data.enquiry.partyId ? parties.find((p) => p.id === data.enquiry.partyId)?.name ?? null : null;

  return (
    <>
    <EnquiryDetailView
      editor={can(qkUser, "qk:enquiry:update") ? <LineEditor kind="enquiry" id={id} initial={data.items.map((i) => ({ description: i.description, qty: i.qty, uom: i.uom ?? "", itemId: i.itemId, meta: i.meta, rate: "0", taxRate: "0", discountPct: "0" }))} /> : undefined}
      enquiry={{
        id: data.enquiry.id,
        enquiryNo: data.enquiry.enquiryNo,
        subject: data.enquiry.subject,
        details: data.enquiry.details,
        meta: data.enquiry.meta,
        status: data.enquiry.status,
        contactName: data.enquiry.contactName,
        expectedValue: data.enquiry.expectedValue,
        nextFollowUpAt: data.enquiry.nextFollowUpAt,
        partyId: data.enquiry.partyId,
      }}
      items={data.items.map((it) => ({ id: it.id, description: it.description, qty: it.qty, uom: it.uom }))}
      followups={data.followups.map((f) => ({
        id: f.id,
        note: f.note,
        dueAt: f.dueAt,
        doneAt: f.doneAt,
        createdAt: f.createdAt,
      }))}
      partyName={partyName}
      canUpdate={can(qkUser, "qk:enquiry:update")}
      canManageFollowups={can(qkUser, "qk:followup:manage")}
      canConvert={can(qkUser, "qk:quotation:create")}
    />
    </>
  );
}

