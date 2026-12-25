import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listMovements } from "@nimasu/qk-inventory";
import { MovementLogView } from "@nimasu/qk-inventory/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:inventory:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to inventory.</div>;
  const movements = await listMovements(tenant.id, { limit: 200 });
  return <MovementLogView movements={movements} />;
}

