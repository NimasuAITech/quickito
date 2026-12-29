import { TimelineSwitch } from "@/components/TimelineSwitch";
import { timelineEnabled, toTimeline } from "@/lib/timeline";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listDispatches } from "@nimasu/qk-billing";
import { DispatchesListView } from "@nimasu/qk-billing/ui";

export default async function DispatchesPage() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:dispatch:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to dispatches.</div>;

  const [dispatches, showTimeline] = await Promise.all([
    listDispatches(tenant.id),
    timelineEnabled(tenant.id, tenant.slug),
  ]);

  return (
    <TimelineSwitch rows={showTimeline ? toTimeline(dispatches, "/dashboard/billing/dispatches") : null}>
      <DispatchesListView
        dispatches={dispatches}
        canCreate={can(qkUser, "qk:dispatch:create")}
      />
    </TimelineSwitch>
  );
}
