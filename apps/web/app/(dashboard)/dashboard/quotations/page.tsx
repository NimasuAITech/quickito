import { TimelineSwitch } from "@/components/TimelineSwitch";
import { timelineEnabled, toTimeline } from "@/lib/timeline";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listQuotations } from "@nimasu/qk-enquiry";
import { QuotationsView } from "@nimasu/qk-enquiry/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:quotation:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to quotations.</div>;
  const [quotations, showTimeline] = await Promise.all([
    listQuotations(tenant.id),
    timelineEnabled(tenant.id, tenant.slug),
  ]);
  return (
    <TimelineSwitch rows={showTimeline ? toTimeline(quotations, "/dashboard/quotations") : null}>
    <QuotationsView quotations={quotations} canCreate={can(qkUser, "qk:quotation:create")} />
    </TimelineSwitch>
  );
}

