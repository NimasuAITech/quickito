import { TimelineSwitch } from "@/components/TimelineSwitch";
import { timelineEnabled, toTimeline } from "@/lib/timeline";
import { SyncButton } from "@/components/QuoteExtras";
import { redirect } from "next/navigation";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listInvoices, getBillingMetrics } from "@nimasu/qk-billing";

function moneyInr(v: string | number | null | undefined): string {
  const n = Number(v) || 0;
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);
}

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-5">
      <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">{label}</div>
      <div className="text-2xl font-semibold text-gray-900">{value}</div>
      {sub && <div className="text-xs text-gray-400 mt-1">{sub}</div>}
    </div>
  );
}

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  finalised: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-600",
};

export default async function InvoicesPage() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:invoice:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to invoices.</div>;

  const [invoices, metrics] = await Promise.all([
    listInvoices(tenant.id),
    getBillingMetrics(tenant.id),
  ]);

  const canCreate = can(qkUser, "qk:invoice:create");

  return (
    <TimelineSwitch rows={timelineEnabled(tenant.slug) ? toTimeline(invoices, "/dashboard/billing/invoices") : null}>
    <>
    <SyncButton />
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-1">Billing</div>
          <h1 className="text-2xl font-semibold text-gray-900">Invoices</h1>
        </div>
        {canCreate && (
          <a
            href="/dashboard/billing/invoices/new"
            data-track="invoice:new"
            className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            + New Invoice
          </a>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Invoiced (finalised)" value={moneyInr(metrics.invoicedValue)} />
        <StatCard label="Outstanding" value={moneyInr(metrics.outstandingValue)} />
        <StatCard label="Drafts" value={String(metrics.draftCount)} />
        <StatCard label="Dispatches" value={String(metrics.dispatchCount)} />
      </div>

      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Invoice #</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Customer</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">SO #</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Date</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
              <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Amount</th>
              <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Outstanding</th>
            </tr>
          </thead>
          <tbody>
            {invoices.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center text-gray-400 py-12">
                  No invoices yet.{canCreate && " Create your first invoice from a sales order."}
                </td>
              </tr>
            )}
            {invoices.map((inv) => {
              const outstanding = Math.max(0, Number(inv.grandTotal) - Number(inv.amountPaid));
              return (
                <tr key={inv.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-800">{inv.invoiceNo}</td>
                  <td className="px-4 py-3 text-gray-700">{inv.partyName ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-xs">{inv.soNo ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {new Date(inv.invoiceDate).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_BADGE[inv.status] ?? "bg-gray-100 text-gray-600"}`}>
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-gray-800 font-medium tabular-nums">
                    {moneyInr(inv.grandTotal)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <span className={outstanding > 0 ? "text-amber-600 font-medium" : "text-gray-400"}>
                      {inv.status === "cancelled" ? "—" : moneyInr(outstanding)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
    </>
    </TimelineSwitch>
  );
}

