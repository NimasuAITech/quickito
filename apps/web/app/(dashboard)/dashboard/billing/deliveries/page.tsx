import { TimelineSwitch } from "@/components/TimelineSwitch";
import { timelineEnabled, toTimeline } from "@/lib/timeline";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listDeliveries } from "@nimasu/qk-billing";

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-gray-100 text-gray-600",
  packed: "bg-blue-100 text-blue-700",
  dispatched: "bg-amber-100 text-amber-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-600",
};

export default async function DeliveriesPage() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:dispatch:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to deliveries.</div>;

  const deliveries = await listDeliveries(tenant.id);
  const canCreate = can(qkUser, "qk:dispatch:create");

  return (
    <TimelineSwitch rows={timelineEnabled(tenant.slug) ? toTimeline(deliveries, null) : null}>
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-1">Billing</div>
          <h1 className="text-2xl font-semibold text-gray-900">Deliveries</h1>
        </div>
        {canCreate && (
          <a
            href="/dashboard/billing/deliveries/new"
            data-track="delivery:new"
            className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            + New Delivery
          </a>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Delivery #</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Customer</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">SO #</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Invoice #</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Date</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center text-gray-400 py-12">
                  No deliveries yet.
                </td>
              </tr>
            )}
            {deliveries.map((del) => (
              <tr key={del.id} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs text-gray-800">{del.deliveryNo}</td>
                <td className="px-4 py-3 text-gray-700">{del.partyName ?? "—"}</td>
                <td className="px-4 py-3 text-gray-500 font-mono text-xs">{del.soNo ?? "—"}</td>
                <td className="px-4 py-3 text-gray-500 font-mono text-xs">{del.invoiceNo ?? "—"}</td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {new Date(del.deliveryDate).toLocaleDateString("en-IN")}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_BADGE[del.status] ?? "bg-gray-100 text-gray-600"}`}>
                    {del.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
    </TimelineSwitch>
  );
}

