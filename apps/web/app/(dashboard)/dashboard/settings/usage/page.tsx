import { redirect } from "next/navigation";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { getTenantUsage } from "@nimasu/platform-metering";
import { withTenant } from "@/lib/active-db";
import { aiUsageEvents } from "@nimasu/db-core";
import { and, eq, gte, lte, sum, count } from "drizzle-orm";

export default async function UsagePage() {
  const [tenant, { tenantUser, qkUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  const isAdmin =
    tenantUser.tenantRole === "owner" ||
    tenantUser.tenantRole === "admin" ||
    qkUser.qkRoles?.includes("factory_admin");

  if (!isAdmin) {
    redirect("/dashboard/settings");
  }

  const now = new Date();
  const from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [usageRows, aiRows] = await Promise.all([
    getTenantUsage(tenant.id, { from, to: now }),
    withTenant(tenant.id, (tx) =>
      tx
        .select({
          totalPromptTokens: sum(aiUsageEvents.promptTokens),
          totalCompletionTokens: sum(aiUsageEvents.completionTokens),
          totalCostUsd: sum(aiUsageEvents.costUsd),
          callCount: count(),
        })
        .from(aiUsageEvents)
        .where(
          and(
            eq(aiUsageEvents.tenantId, tenant.id),
            gte(aiUsageEvents.createdAt, from),
            lte(aiUsageEvents.createdAt, now)
          )
        )
    ),
  ]);

  const apiCallRow = usageRows.find((r) => r.metric === "api_call" && r.moduleId === "api");
  const totalApiCalls = apiCallRow?.totalValue ?? 0;

  const ai = aiRows[0];
  const totalAiCalls = Number(ai?.callCount ?? 0);
  const totalPromptTokens = Number(ai?.totalPromptTokens ?? 0);
  const totalCompletionTokens = Number(ai?.totalCompletionTokens ?? 0);
  const totalTokens = totalPromptTokens + totalCompletionTokens;
  const totalCostUsd = Number(ai?.totalCostUsd ?? 0);

  const otherMetrics = usageRows.filter(
    (r) => !(r.metric === "api_call" && r.moduleId === "api")
  );

  return (
    <div>
      <h2 className="text-lg font-medium text-gray-900 mb-2">Usage</h2>
      <p className="text-sm text-gray-500 mb-6">Last 30 days</p>

      <div className="grid grid-cols-2 gap-4 mb-8 sm:grid-cols-4">
        <StatCard label="API Calls" value={totalApiCalls.toLocaleString()} />
        <StatCard label="AI Calls" value={totalAiCalls.toLocaleString()} />
        <StatCard
          label="AI Tokens"
          value={totalTokens >= 1_000_000
            ? `${(totalTokens / 1_000_000).toFixed(2)}M`
            : totalTokens >= 1_000
            ? `${(totalTokens / 1_000).toFixed(1)}K`
            : totalTokens.toLocaleString()}
        />
        <StatCard
          label="Est. AI Cost"
          value={`$${totalCostUsd.toFixed(4)}`}
        />
      </div>

      {otherMetrics.length > 0 && (
        <>
          <h3 className="text-sm font-medium text-gray-700 mb-3">Action Counts</h3>
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Module</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Metric</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Total</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Events</th>
                </tr>
              </thead>
              <tbody>
                {otherMetrics.map((row) => (
                  <tr
                    key={`${row.moduleId}:${row.metric}`}
                    className="border-b border-gray-50 hover:bg-gray-50"
                  >
                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">{row.moduleId}</td>
                    <td className="px-4 py-3 text-gray-700">{row.metric}</td>
                    <td className="px-4 py-3 text-gray-700 text-right">{row.totalValue.toLocaleString()}</td>
                    <td className="px-4 py-3 text-gray-400 text-right">{row.eventCount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {otherMetrics.length === 0 && totalApiCalls === 0 && totalAiCalls === 0 && (
        <p className="text-sm text-gray-400 py-8 text-center">No usage data for this period.</p>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 px-5 py-4">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">{label}</p>
      <p className="text-2xl font-semibold text-gray-900">{value}</p>
    </div>
  );
}

