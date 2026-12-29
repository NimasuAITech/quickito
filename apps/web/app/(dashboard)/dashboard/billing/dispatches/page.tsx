import { TimelineSwitch } from "@/components/TimelineSwitch";
import { timelineEnabled, toTimeline } from "@/lib/timeline";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listDispatches } from "@nimasu/qk-billing";

export default async function DispatchesPage() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:dispatch:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to dispatches.</div>;

  const dispatches = await listDispatches(tenant.id);
  const canCreate = can(qkUser, "qk:dispatch:create");

  return (
    <TimelineSwitch rows={timelineEnabled(tenant.slug) ? toTimeline(dispatches, null) : null}>
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-1">Billing</div>
          <h1 className="text-2xl font-semibold text-gray-900">Dispatches</h1>
        </div>
        {canCreate && (
          <a
            href="/dashboard/billing/dispatches/new"
            data-track="dispatch:new"
            className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            + New Dispatch
          </a>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Dispatch #</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Delivery #</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Vehicle</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">LR #</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Transporter</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Dispatched</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">ETA</th>
            </tr>
          </thead>
          <tbody>
            {dispatches.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center text-gray-400 py-12">
                  No dispatches yet.
                </td>
              </tr>
            )}
            {dispatches.map((d) => (
              <tr key={d.id} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs text-gray-800">{d.dispatchNo}</td>
                <td className="px-4 py-3 text-gray-500 font-mono text-xs">{d.deliveryNo ?? "—"}</td>
                <td className="px-4 py-3 text-gray-700">{d.vehicleNo ?? "—"}</td>
                <td className="px-4 py-3 text-gray-500 font-mono text-xs">{d.lrNo ?? "—"}</td>
                <td className="px-4 py-3 text-gray-600">{d.transporterName ?? "—"}</td>
                <td className="px-4 py-3 text-gray-400 text-xs">
                  {new Date(d.dispatchedAt).toLocaleDateString("en-IN")}
                </td>
                <td className="px-4 py-3 text-gray-400 text-xs">
                  {d.estimatedArrivalAt ? new Date(d.estimatedArrivalAt).toLocaleDateString("en-IN") : "—"}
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

