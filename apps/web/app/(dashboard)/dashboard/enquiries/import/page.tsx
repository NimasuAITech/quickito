import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listPartyOptions } from "@nimasu/qk-enquiry";
import { EnquiryImportWizard } from "@nimasu/qk-enquiry/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:enquiry:create"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to create inquiries.</div>;

  const parties = await listPartyOptions(tenant.id);
  return <EnquiryImportWizard parties={parties.map((p) => ({ id: p.id, name: p.name }))} />;
}

