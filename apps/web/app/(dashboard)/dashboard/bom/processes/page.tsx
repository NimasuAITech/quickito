import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listProcesses, listMachineOptions } from "@nimasu/qk-bom";
import { ProcessListView } from "@nimasu/qk-bom/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:bom:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to processes.</div>;

  const [processes, machines] = await Promise.all([
    listProcesses(tenant.id),
    listMachineOptions(tenant.id),
  ]);

  return <ProcessListView processes={processes} machines={machines} canManage={can(qkUser, "qk:process:manage")} />;
}

