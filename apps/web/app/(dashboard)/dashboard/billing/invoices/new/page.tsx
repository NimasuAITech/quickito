import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listBillableSalesOrders } from "@nimasu/qk-billing";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:invoice:create"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to create invoices.</div>;

  const billableSos = await listBillableSalesOrders(tenant.id);

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <a href="/dashboard/billing/invoices" className="text-sm text-gray-400 hover:text-gray-600">← Invoices</a>
        <h1 className="text-2xl font-semibold text-gray-900 mt-2">New Invoice</h1>
        <p className="text-sm text-gray-500 mt-1">Select a sales order to generate an invoice, or create a standalone invoice.</p>
      </div>

      {billableSos.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden mb-6">
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <h2 className="text-sm font-medium text-gray-700">Invoice from Sales Order</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase tracking-wide">SO #</th>
                <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase tracking-wide">Customer</th>
                <th className="text-right px-4 py-2 text-xs font-medium text-gray-500 uppercase tracking-wide">Order Value</th>
                <th className="text-right px-4 py-2 text-xs font-medium text-gray-500 uppercase tracking-wide">Already Invoiced</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {billableSos.map((so) => {
                const remaining = Math.max(0, Number(so.grandTotal) - Number(so.invoicedTotal));
                return (
                  <tr key={so.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs text-gray-800">{so.soNo}</td>
                    <td className="px-4 py-3 text-gray-700">{so.partyName ?? "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-gray-700">
                      ₹{Number(so.grandTotal).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-gray-500">
                      {Number(so.invoicedTotal) > 0 ? `₹${Number(so.invoicedTotal).toLocaleString("en-IN")}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action="/api/qk/invoices" method="GET">
                        <input type="hidden" name="fromSo" value={so.id} />
                        <a
                          href={`/dashboard/billing/invoices/new?fromSo=${so.id}`}
                          data-track="invoice:from-so"
                          className="text-xs text-primary hover:underline font-medium"
                        >
                          Generate →
                        </a>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {billableSos.length === 0 && (
        <div className="bg-white rounded-xl border border-dashed border-gray-200 p-8 text-center text-gray-400 text-sm mb-6">
          No confirmed sales orders available to invoice.
        </div>
      )}

      <div className="text-center">
        <a
          href="/dashboard/billing/invoices/new?direct=1"
          data-track="invoice:new-direct"
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          + Create standalone invoice without a sales order
        </a>
      </div>
    </div>
  );
}

