import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listMachines, listTools } from "@nimasu/qk-bom";
import { ResourcesView } from "@nimasu/qk-bom/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:bom:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to this page.</div>;

  const [machines, tools] = await Promise.all([
    listMachines(tenant.id),
    listTools(tenant.id),
  ]);

  return <ResourcesView machines={machines} tools={tools} canManage={can(qkUser, "qk:process:manage")} />;
}

