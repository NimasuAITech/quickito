import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { ImportWizard, type ExtractedLineItem } from "@nimasu/qk-shared/ui-kit";

export default async function Page() {
  const { qkUser } = await requireSession();
  await requireTenantContext();
  if (!can(qkUser, "qk:purchase:create"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to create purchase orders.</div>;

  return (
    <ImportWizard
      docType="purchase_order"
      eyebrow="Engineering & Supply"
      title="Import purchase order from document"
      subtitle="Upload a supplier quote or RFQ. AI extracts the lines for your review; assign the supplier after creating."
      backHref="/dashboard/purchase/orders"
      fields={[
        { key: "supplierName", label: "Supplier (name from doc — set on the record after)" },
        { key: "expectedBy", label: "Expected by", type: "date" },
        { key: "terms", label: "Terms", type: "textarea" },
      ]}
      saveable
      submitUrl="/api/qk/purchase/orders"
      buildBody={(values, items: ExtractedLineItem[]) => ({
        supplierId: null,
        expectedBy: values.expectedBy || null,
        terms: values.terms || null,
        notes: values.supplierName ? `Imported — supplier named "${values.supplierName}" (assign on record)` : null,
        items: (items.length ? items : [{ description: "Imported line" }]).map((it) => ({
          itemId: null,
          description: String(it.description ?? "Item"),
          hsn: it.hsn != null ? String(it.hsn) : null,
          qty: it.qty != null ? String(it.qty) : "1",
          uom: it.uom != null ? String(it.uom) : null,
          rate: it.rate != null ? String(it.rate) : "0",
          taxRate: it.taxRate != null ? String(it.taxRate) : "18",
        })),
      })}
      redirectTo={(id) => (id ? `/dashboard/purchase/orders/${id}` : "/dashboard/purchase/orders")}
    />
  );
}

