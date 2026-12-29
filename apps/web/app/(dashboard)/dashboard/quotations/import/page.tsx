import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { QuotationImport } from "@/components/QuotationImport";

export default async function Page() {
  const { qkUser } = await requireSession();
  await requireTenantContext();
  if (!can(qkUser, "qk:quotation:create"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to create quotations.</div>;

  return (
    <QuotationImport />
  );
}

