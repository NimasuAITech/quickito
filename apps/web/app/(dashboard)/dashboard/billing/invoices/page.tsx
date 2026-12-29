import { TimelineSwitch } from "@/components/TimelineSwitch";
import { timelineEnabled, toTimeline } from "@/lib/timeline";
import { SyncButton } from "@/components/QuoteExtras";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listInvoices, getBillingMetrics } from "@nimasu/qk-billing";
import { InvoicesListView } from "@nimasu/qk-billing/ui";

export default async function InvoicesPage() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:invoice:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to invoices.</div>;

  const [invoices, metrics, showTimeline] = await Promise.all([
    listInvoices(tenant.id),
    getBillingMetrics(tenant.id),
    timelineEnabled(tenant.id, tenant.slug),
  ]);

  const canCreate = can(qkUser, "qk:invoice:create");

  return (
    <TimelineSwitch rows={showTimeline ? toTimeline(invoices, "/dashboard/billing/invoices") : null}>
      <InvoicesListView
        invoices={invoices}
        metrics={metrics}
        canCreate={canCreate}
        extraActions={canCreate ? <SyncButton /> : undefined}
      />
    </TimelineSwitch>
  );
}
