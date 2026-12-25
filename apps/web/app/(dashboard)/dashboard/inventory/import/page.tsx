import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { ImportWizard } from "@nimasu/qk-shared/ui-kit";

export default async function Page() {
  const { qkUser } = await requireSession();
  await requireTenantContext();
  if (!can(qkUser, "qk:master:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to the item master.</div>;

  // Review-only: there is no item-master create API yet (adding one is out of
  // scope for this pass). Extract + review + export the product list.
  return (
    <ImportWizard
      docType="product_list"
      eyebrow="Production & Control"
      title="Import product list"
      subtitle="Upload a product or price list. AI extracts the rows for your review; a bulk item-import flow is coming — export to continue for now."
      backHref="/dashboard/inventory"
      fields={[]}
      saveable={false}
    />
  );
}

