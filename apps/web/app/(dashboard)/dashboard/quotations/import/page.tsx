import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { ImportWizard, type ExtractedLineItem } from "@nimasu/qk-shared/ui-kit";

export default async function Page() {
  const { qkUser } = await requireSession();
  await requireTenantContext();
  if (!can(qkUser, "qk:quotation:create"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to create quotations.</div>;

  return (
    <ImportWizard
      docType="quotation"
      eyebrow="Commercial"
      title="Import quotation from document"
      subtitle="Upload a quote or price list. AI extracts the fields for your review; assign the customer after creating."
      backHref="/dashboard/quotations"
      fields={[
        { key: "partyName", label: "Customer (name from doc — set on the record after)" },
        { key: "validTill", label: "Valid till", type: "date" },
        { key: "terms", label: "Terms", type: "textarea" },
      ]}
      saveable
      submitUrl="/api/qk/quotations"
      buildBody={(values, items: ExtractedLineItem[]) => ({
        partyId: null,
        validTill: values.validTill || null,
        terms: values.terms || null,
        notes: values.partyName ? `Imported — customer named "${values.partyName}" (assign on record)` : null,
        items: (items.length ? items : [{ description: "Imported line" }]).map((it) => ({
          description: String(it.description ?? "Item"),
          hsn: it.hsn != null ? String(it.hsn) : null,
          qty: it.qty != null ? String(it.qty) : "1",
          uom: it.uom != null ? String(it.uom) : null,
          rate: it.rate != null ? String(it.rate) : "0",
          taxRate: it.taxRate != null ? String(it.taxRate) : "18",
        })),
      })}
      redirectTo={(id) => (id ? `/dashboard/quotations/${id}` : "/dashboard/quotations")}
    />
  );
}

