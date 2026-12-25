import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listBoms, getBomMetrics, listFinishedGoodOptions, listProcessOptions } from "@nimasu/qk-bom";
import { BomListView } from "@nimasu/qk-bom/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:bom:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to BoMs.</div>;

  const [boms, metrics, items, processes] = await Promise.all([
    listBoms(tenant.id),
    getBomMetrics(tenant.id),
    listFinishedGoodOptions(tenant.id),
    listProcessOptions(tenant.id),
  ]);

  return (
    <BomListView
      boms={boms}
      metrics={metrics}
      items={items}
      processes={processes}
      canCreate={can(qkUser, "qk:bom:create")}
    />
  );
}

