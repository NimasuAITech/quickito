import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getBom } from "@nimasu/qk-bom";
import { BomDetailView } from "@nimasu/qk-bom/ui";
import { notFound } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ bomId: string }> }) {
  const { bomId } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:bom:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to BoMs.</div>;

  const bom = await getBom(tenant.id, bomId);
  if (!bom) notFound();

  return <BomDetailView bom={bom} canPublish={can(qkUser, "qk:bom:publish")} />;
}

