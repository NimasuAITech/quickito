import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getInvoice } from "@nimasu/qk-billing";
import { getEinvoiceLog, getComplianceStatus } from "@nimasu/qk-compliance";

function moneyInr(v: string | number | null | undefined): string {
  const n = Number(v) || 0;
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);
}

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  finalised: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-600",
};

const LOG_STATUS_BADGE: Record<string, string> = {
  success: "bg-green-100 text-green-700",
  failed: "bg-red-100 text-red-600",
  pending: "bg-yellow-100 text-yellow-700",
};

const ACTION_LABEL: Record<string, string> = {
  generate_irn: "Generate IRN",
  cancel_irn: "Cancel IRN",
  generate_eway: "Generate E-way",
  cancel_eway: "Cancel E-way",
  get_einvoice: "Fetch E-invoice",
};

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();

  if (!can(qkUser, "qk:invoice:read")) {
    return <div className="text-sm text-muted-foreground">You don&apos;t have access to invoices.</div>;
  }

  const invoiceData = await getInvoice(tenant.id, id);
  if (!invoiceData) notFound();
  const { invoice, items, party, so } = invoiceData;

  const canCompliance = can(qkUser, "qk:compliance:generate-einvoice");
  const canEway = can(qkUser, "qk:compliance:generate-eway");
  const canCancelIrn = can(qkUser, "qk:compliance:cancel-einvoice");

  const [logData, status] = await Promise.all([
    getEinvoiceLog(tenant.id, id).catch(() => [] as any[]),
    getComplianceStatus(tenant.id, id).catch(() => null),
  ]);

  const outstanding = Math.max(0, Number(invoice.grandTotal) - Number(invoice.amountPaid));

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <a href="/dashboard/billing/invoices" className="text-xs text-gray-400 hover:text-gray-600 mb-1 inline-block">← Invoices</a>
          <h1 className="text-2xl font-semibold text-gray-900 font-mono">{invoice.invoiceNo}</h1>
          <div className="flex items-center gap-2 mt-1">
            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_BADGE[invoice.status] ?? "bg-gray-100 text-gray-600"}`}>
              {invoice.status}
            </span>
            {status?.irn && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700">
                IRN Issued
              </span>
            )}
            {status?.ewayBillNo && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-700">
                E-way Active
              </span>
            )}
          </div>
        </div>

        {/* Compliance action buttons — server-rendered; actions go through the API */}
        {invoice.status === "finalised" && (
          <div className="flex gap-2">
            {canCompliance && !status?.irn && (
              <form action={`/api/qk/invoices/${id}/generate-einvoice`} method="POST">
                <button type="submit" className="bg-blue-600 text-white px-3 py-2 rounded-lg text-xs font-medium hover:bg-blue-700 transition-colors" data-track="invoice:generate-irn">
                  Generate IRN
                </button>
              </form>
            )}
            {canEway && status?.irn && !status?.ewayBillNo && (
              <form action={`/api/qk/invoices/${id}/generate-eway`} method="POST">
                <button type="submit" className="bg-purple-600 text-white px-3 py-2 rounded-lg text-xs font-medium hover:bg-purple-700 transition-colors" data-track="invoice:generate-eway">
                  Generate E-way
                </button>
              </form>
            )}
            {canCancelIrn && status?.irn && (
              <form action={`/api/qk/invoices/${id}/cancel-einvoice`} method="POST">
                <button type="submit" className="border border-red-300 text-red-600 px-3 py-2 rounded-lg text-xs font-medium hover:bg-red-50 transition-colors" data-track="invoice:cancel-irn">
                  Cancel IRN
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Invoice info */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Invoice Details</h2>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Customer</dt>
              <dd className="text-gray-800 font-medium mt-0.5">{party?.name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Sales Order</dt>
              <dd className="text-gray-800 mt-0.5 font-mono text-xs">{so?.soNo ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Invoice Date</dt>
              <dd className="text-gray-800 mt-0.5">{new Date(invoice.invoiceDate).toLocaleDateString("en-IN")}</dd>
            </div>
            {invoice.dueDate && (
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wide">Due Date</dt>
                <dd className="text-gray-800 mt-0.5">{new Date(invoice.dueDate).toLocaleDateString("en-IN")}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Subtotal</dt>
              <dd className="text-gray-800 mt-0.5 tabular-nums">{moneyInr(invoice.subtotal)}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Tax</dt>
              <dd className="text-gray-800 mt-0.5 tabular-nums">{moneyInr(invoice.taxTotal)}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Grand Total</dt>
              <dd className="text-xl font-semibold text-gray-900 mt-0.5 tabular-nums">{moneyInr(invoice.grandTotal)}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Outstanding</dt>
              <dd className={`text-xl font-semibold mt-0.5 tabular-nums ${outstanding > 0 ? "text-amber-600" : "text-gray-400"}`}>
                {invoice.status === "cancelled" ? "—" : moneyInr(outstanding)}
              </dd>
            </div>
          </dl>
        </div>

        {/* IRN / compliance panel */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">E-invoice / Compliance</h2>
          {!status ? (
            <p className="text-xs text-gray-400">Compliance data unavailable.</p>
          ) : (
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wide">Mode</dt>
                <dd className="mt-0.5">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${status.mode === "mock" ? "bg-gray-100 text-gray-600" : status.mode === "sandbox" ? "bg-yellow-100 text-yellow-700" : "bg-green-100 text-green-700"}`}>
                    {status.mode}
                  </span>
                  {!status.credentialsConfigured && (
                    <span className="ml-2 text-xs text-amber-600">No credentials configured</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wide">IRN</dt>
                <dd className="mt-0.5 font-mono text-xs break-all text-gray-700">
                  {status.irn ?? <span className="text-gray-400 font-sans">—</span>}
                </dd>
              </div>
              {status.ackNo && (
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wide">ACK No</dt>
                  <dd className="mt-0.5 font-mono text-xs text-gray-700">{status.ackNo}</dd>
                </div>
              )}
              {status.ackDate && (
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wide">ACK Date</dt>
                  <dd className="mt-0.5 text-xs text-gray-700">{new Date(status.ackDate).toLocaleString("en-IN")}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wide">E-way Bill</dt>
                <dd className="mt-0.5 font-mono text-xs text-gray-700">
                  {status.ewayBillNo ?? <span className="text-gray-400 font-sans">—</span>}
                </dd>
              </div>
              {status.ewayValidUpto && (
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wide">Valid Upto</dt>
                  <dd className="mt-0.5 text-xs text-gray-700">{new Date(status.ewayValidUpto).toLocaleDateString("en-IN")}</dd>
                </div>
              )}
            </dl>
          )}
          {!status?.credentialsConfigured && (
            <a href="/dashboard/settings/compliance" className="block mt-4 text-xs text-blue-600 hover:underline">
              Configure GSP credentials →
            </a>
          )}
        </div>
      </div>

      {/* Line items */}
      {items.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden mb-8">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-700">Line Items</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Description</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">HSN</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Qty</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Rate</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Tax %</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Total</th>
              </tr>
            </thead>
            <tbody>
              {(items as any[]).map((item: any, i: number) => (
                <tr key={item.id ?? i} className="border-b border-gray-50">
                  <td className="px-4 py-3 text-gray-800">{item.description}</td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-xs">{item.hsn ?? "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-700">{item.qty}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-700">{moneyInr(item.rate)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-700">{item.taxRate}%</td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-gray-800">{moneyInr(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* E-invoice audit log */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-700">E-invoice Log</h2>
        </div>
        {logData.length === 0 ? (
          <div className="text-center text-gray-400 py-8 text-sm">No compliance actions recorded.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Action</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">IRN</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Error</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">When</th>
              </tr>
            </thead>
            <tbody>
              {(logData as any[]).map((entry: any) => (
                <tr key={entry.id} className="border-b border-gray-50">
                  <td className="px-4 py-3 text-gray-700 text-xs">{ACTION_LABEL[entry.action] ?? entry.action}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${LOG_STATUS_BADGE[entry.status] ?? "bg-gray-100 text-gray-600"}`}>
                      {entry.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600 max-w-[180px] truncate">
                    {entry.irn ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-red-600">
                    {entry.errorCode ? `${entry.errorCode}: ${entry.errorMessage ?? ""}` : ""}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400">
                    {new Date(entry.createdAt).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

