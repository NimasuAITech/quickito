import { TimelineSwitch } from "@/components/TimelineSwitch";
import { timelineEnabled, toTimeline } from "@/lib/timeline";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listDeliveries } from "@nimasu/qk-billing";
import { DeliveriesListView } from "@nimasu/qk-billing/ui";

export default async function DeliveriesPage() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:dispatch:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to deliveries.</div>;

  const [deliveries, showTimeline] = await Promise.all([
    listDeliveries(tenant.id),
    timelineEnabled(tenant.id, tenant.slug),
  ]);

  return (
    <TimelineSwitch rows={showTimeline ? toTimeline(deliveries, "/dashboard/billing/deliveries") : null}>
      <DeliveriesListView
        deliveries={deliveries}
        canCreate={can(qkUser, "qk:dispatch:create")}
      />
    </TimelineSwitch>
  );
}
