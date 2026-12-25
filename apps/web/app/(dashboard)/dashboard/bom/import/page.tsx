import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { ImportWizard } from "@nimasu/qk-shared/ui-kit";

export default async function Page() {
  const { qkUser } = await requireSession();
  await requireTenantContext();
  if (!can(qkUser, "qk:bom:create"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to create BoMs.</div>;

  // Review-only: creating a BoM requires resolving the finished good + each
  // component to real item IDs, which free-text extraction can't do reliably.
  // The reviewed result can be exported, then entered via the BoM builder.
  return (
    <ImportWizard
      docType="bom"
      eyebrow="Engineering & Supply"
      title="Import BoM from document"
      subtitle="Upload a bill of materials. AI extracts the structure for your review; create the BoM in the builder so components map to real items."
      backHref="/dashboard/bom"
      fields={[{ key: "finishedGood", label: "Finished good" }]}
      saveable={false}
    />
  );
}

