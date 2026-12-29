import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can, getCompanyProfile } from "@nimasu/qk-shared";
import { getInvoice } from "@nimasu/qk-billing";
import { getEinvoiceLog, getComplianceStatus } from "@nimasu/qk-compliance";
import { InvoiceDetailView } from "@nimasu/qk-billing/ui";
import { LineEditor } from "@/components/LineEditor";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();

  if (!can(qkUser, "qk:invoice:read")) {
    return <div className="text-sm text-muted-foreground">You don&apos;t have access to invoices.</div>;
  }

  const [invoiceData, profile] = await Promise.all([
    getInvoice(tenant.id, id),
    getCompanyProfile(tenant.id),
  ]);
  if (!invoiceData) notFound();
  const { invoice, items, party, so } = invoiceData;

  const canUpdate = can(qkUser, "qk:invoice:update");
  const canCancel = can(qkUser, "qk:invoice:cancel");
  const canCompliance = can(qkUser, "qk:compliance:generate-einvoice");
  const canEway = can(qkUser, "qk:compliance:generate-eway");
  const canCancelIrn = can(qkUser, "qk:compliance:cancel-einvoice");

  const [logData, status] = await Promise.all([
    getEinvoiceLog(tenant.id, id).catch(() => [] as any[]),
    getComplianceStatus(tenant.id, id).catch(() => null),
  ]);

  const isDraft = invoice.status === "draft";

  return (
    <InvoiceDetailView
      invoice={invoice as any}
      items={items as any[]}
      party={
        party
          ? {
              name: party.name,
              gstin: party.gstin,
              stateCode: party.stateCode,
              billingAddress: party.billingAddress,
              city: party.city,
              state: party.state,
              pincode: party.pincode,
            }
          : null
      }
      so={so ? { id: so.id, soNo: so.soNo } : null}
      profile={profile ?? null}
      tenantName={tenant.name}
      complianceStatus={status}
      einvoiceLogs={logData}
      canUpdate={canUpdate}
      canCancel={canCancel}
      canCompliance={canCompliance}
      canEway={canEway}
      canCancelIrn={canCancelIrn}
      editor={
        isDraft && canUpdate ? (
          <LineEditor
            kind="invoice"
            id={id}
            initial={(items as any[]).map((i) => ({
              description: i.description,
              qty: i.qty,
              uom: i.uom ?? "",
              rate: i.rate,
              taxRate: i.taxRate,
              discountPct: "0",
              hsn: i.hsn,
            }))}
          />
        ) : undefined
      }
    />
  );
}
