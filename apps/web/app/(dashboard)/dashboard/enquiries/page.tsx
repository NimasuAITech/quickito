import { TimelineSwitch } from "@/components/TimelineSwitch";
import { timelineEnabled, toTimeline } from "@/lib/timeline";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listEnquiries, getEnquiryMetrics, listPartyOptions } from "@nimasu/qk-enquiry";
import { EnquiriesView } from "@nimasu/qk-enquiry/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:enquiry:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to enquiries.</div>;
  const [enquiries, metrics, parties, showTimeline] = await Promise.all([
    listEnquiries(tenant.id),
    getEnquiryMetrics(tenant.id),
    listPartyOptions(tenant.id),
    timelineEnabled(tenant.id, tenant.slug),
  ]);
  return (
    <TimelineSwitch rows={showTimeline ? toTimeline(enquiries, "/dashboard/enquiries") : null}>
    <EnquiriesView
      enquiries={enquiries}
      metrics={metrics}
      parties={parties.map((p) => ({ id: p.id, name: p.name }))}
      canCreate={can(qkUser, "qk:enquiry:create")}
      canUpdate={can(qkUser, "qk:enquiry:update")}
    />
    </TimelineSwitch>
  );
}

