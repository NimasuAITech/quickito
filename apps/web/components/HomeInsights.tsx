import Link from "next/link";
import { can } from "@nimasu/qk-shared";
import { listInvoices } from "@nimasu/qk-billing";
import { listEnquiries } from "@nimasu/qk-enquiry";
import { listSalesOrders } from "@nimasu/qk-sales";
import type { QkUser } from "@nimasu/types";

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const card = "rounded-xl border border-border bg-card p-5";

/** Live figures for the signed-in company; each card respects the user's permissions. */
export async function HomeInsights({ tenantId, user }: { tenantId: string; user: QkUser }) {
  const [invoices, enquiries, orders] = await Promise.all([
    can(user, "qk:invoice:read") ? listInvoices(tenantId).catch(() => []) : null,
    can(user, "qk:enquiry:read") ? listEnquiries(tenantId).catch(() => []) : null,
    can(user, "qk:sales-order:read") ? listSalesOrders(tenantId).catch(() => []) : null,
  ]);
  const live = (invoices ?? []).filter((i: any) => i.status !== "cancelled" && i.status !== "draft");
  const months = [5, 4, 3, 2, 1, 0].map((back) => {
    const d = new Date(new Date().getFullYear(), new Date().getMonth() - back, 1);
    const total = live.filter((i: any) => { const x = new Date(i.invoiceDate); return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); })
      .reduce((s: number, i: any) => s + Number(i.grandTotal), 0);
    return { name: d.toLocaleDateString("en-IN", { month: "short" }), total };
  });
  const max = Math.max(1, ...months.map((m) => m.total));
  const activity = [
    ...(enquiries ?? []).map((e: any) => ({ at: e.createdAt, text: `${e.enquiryNo} · ${e.subject}`, href: `/dashboard/enquiries/${e.id}` })),
    ...(orders ?? []).map((o: any) => ({ at: o.orderDate, text: `${o.soNo} · ${o.partyName ?? ""}`, href: `/dashboard/sales-orders/${o.id}` })),
  ].sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 5);

  return (
    <section className="mb-6 grid gap-4 lg:grid-cols-3">
      {invoices && (
        <div className={card + " lg:col-span-2"}>
          <p className="text-xs font-semibold uppercase text-muted-foreground">Invoiced, last 6 months</p>
          <p className="text-2xl font-bold">{inr(months.reduce((s, m) => s + m.total, 0))}</p>
          <div className="mt-3 flex h-32 items-end gap-3">
            {months.map((m) => (
              <div key={m.name} title={inr(m.total)} className="flex h-full flex-1 flex-col justify-end text-center text-xs">
                <div className="rounded-t bg-primary" style={{ height: `${(m.total / max) * 80}%` }} />
                <span className="mt-1 text-muted-foreground">{m.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {(enquiries || orders) && (
        <div className={card}>
          <p className="text-xs font-semibold uppercase text-muted-foreground">Recent activity</p>
          <ul className="mt-2 space-y-2 text-sm">
            {activity.map((a) => <li key={a.href}><Link href={a.href} className="hover:underline">{a.text}</Link></li>)}
            {!activity.length && <li className="text-muted-foreground">Nothing yet.</li>}
          </ul>
        </div>
      )}
    </section>
  );
}
