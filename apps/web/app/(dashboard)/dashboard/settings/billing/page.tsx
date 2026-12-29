import Link from "next/link";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { getTenantBillingSummary } from "@/lib/trial-billing";
import { formatCurrency } from "@/lib/currency";
import { CreditCard, Clock, CheckCircle2, AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function BillingSettingsPage() {
  const [tenant, { tenantUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  const summary = await getTenantBillingSummary(tenant.id);
  if (!summary) {
    return <div className="text-sm text-muted-foreground">Unable to load billing summary.</div>;
  }

  const isAdmin = tenantUser.tenantRole === "owner" || tenantUser.tenantRole === "admin";

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Subscription &amp; Module Billing</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            14-day free trial, followed by your subscribed plan in your local currency ({summary.currency}).
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold">
          {summary.country} · {summary.currency}
        </span>
      </div>

      {/* Trial / Subscription status card */}
      <div className="qk-data-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={`h-10 w-10 rounded-xl grid place-items-center shrink-0 ${
            summary.isTrialExpired
              ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
              : summary.status === "trial"
              ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
          }`}>
            {summary.isTrialExpired ? (
              <AlertTriangle className="h-5 w-5" />
            ) : summary.status === "trial" ? (
              <Clock className="h-5 w-5" />
            ) : (
              <CheckCircle2 className="h-5 w-5" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">
              {summary.isTrialExpired
                ? "14-day Free Trial Expired"
                : summary.status === "trial"
                ? `14-day Free Trial · ${summary.trialDaysLeft} day${summary.trialDaysLeft === 1 ? "" : "s"} remaining`
                : `Active Paid Subscription${summary.planName ? ` · ${summary.planName}` : ""}`}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {summary.trialEndsAt && summary.status === "trial"
                ? `Trial ends on ${summary.trialEndsAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                : "Billed monthly for your active modules"}
            </p>
            {summary.planPriceLocal != null && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-1">
                Discount applied — fixed {summary.planName} plan rate applies.
              </p>
            )}
          </div>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
            {summary.status === "trial" ? "Post-Trial Plan Rate" : "Current Monthly Billing"}
          </p>
          <p className="text-2xl font-extrabold text-foreground tabular-nums">
            {formatCurrency(summary.effectiveMonthlyLocal, summary.currency)}
            <span className="text-xs font-normal text-muted-foreground">/mo</span>
          </p>
        </div>
      </div>

      {/* Active modules list (total monthly value only) */}
      <div className="qk-data-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Active Modules ({summary.lineItems.length})
            </h3>
          </div>
          {isAdmin && (
            <Link href="/dashboard/settings" className="text-xs font-semibold text-primary hover:underline">
              Change currency in General →
            </Link>
          )}
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="text-left px-5 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Module</th>
              <th className="text-right px-5 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {summary.lineItems.map((item) => (
              <tr key={item.moduleId}>
                <td className="px-5 py-3">
                  <p className="font-medium text-foreground">{item.name}</p>
                  <p className="text-[11px] font-mono text-muted-foreground">{item.moduleId}</p>
                </td>
                <td className="px-5 py-3 text-right">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                    Active
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border bg-muted/30">
              <td className="px-5 py-3 font-bold text-foreground">
                Total Monthly Value ({summary.lineItems.length} active modules{summary.planName ? ` · ${summary.planName} fixed rate` : ""})
              </td>
              <td className="px-5 py-3 text-right text-base font-extrabold text-primary tabular-nums">
                {formatCurrency(summary.effectiveMonthlyLocal, summary.currency)}/mo
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
