import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { ImportWizard } from "@nimasu/qk-shared/ui-kit";

export default async function Page() {
  const { qkUser } = await requireSession();
  await requireTenantContext();
  // Work orders are a future phase (production planning). Gate on a broad read
  // permission so production staff can trial the extractor.
  if (!can(qkUser, "qk:bom:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to this feature.</div>;

  // Review-only: no work-order backend exists yet (future production phase).
  return (
    <ImportWizard
      docType="work_order"
      eyebrow="Production & Control"
      title="Import work order"
      subtitle="Upload a work order. AI extracts the details for your review. Work Orders ship in a later phase — export the result to use it now."
      backHref="/dashboard"
      fields={[
        { key: "reference", label: "Reference" },
        { key: "finishedGood", label: "Product" },
        { key: "qty", label: "Quantity", type: "number" },
        { key: "dueDate", label: "Due date", type: "date" },
      ]}
      saveable={false}
    />
  );
}

