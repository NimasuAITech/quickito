import { TimelineSwitch } from "@/components/TimelineSwitch";
import { timelineEnabled, toTimeline } from "@/lib/timeline";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import {
  listSalesOrders,
  getSalesMetrics,
  listCustomerOptions,
  listItemOptions,
  listConvertibleQuotations,
} from "@nimasu/qk-sales";
import { SalesOrderBoardView } from "@nimasu/qk-sales/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:sales-order:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to sales orders.</div>;

  const [orders, metrics, customers, items, convertibleQuotations, showTimeline] = await Promise.all([
    listSalesOrders(tenant.id),
    getSalesMetrics(tenant.id),
    listCustomerOptions(tenant.id),
    listItemOptions(tenant.id),
    listConvertibleQuotations(tenant.id),
    timelineEnabled(tenant.id, tenant.slug),
  ]);

  return (
    <TimelineSwitch rows={showTimeline ? toTimeline(orders, "/dashboard/sales-orders") : null}>
    <SalesOrderBoardView
      orders={orders}
      metrics={metrics}
      customers={customers}
      items={items}
      convertibleQuotations={convertibleQuotations}
      canCreate={can(qkUser, "qk:sales-order:create")}
    />
    </TimelineSwitch>
  );
}

