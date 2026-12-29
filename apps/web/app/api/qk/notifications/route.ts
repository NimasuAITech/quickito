import { NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listPurchaseOrders } from "@nimasu/qk-purchase";
import { listQuotations } from "@nimasu/qk-enquiry";
import { listInvoices, listDeliveries } from "@nimasu/qk-billing";
import { withApiGuard } from "@/lib/api-handler";

export interface NotificationItem {
  id: string;
  category: string;
  title: string;
  detail: string;
  href: string;
  tone: "warning" | "info";
}

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  const items: NotificationItem[] = [];

  const [pendingPos, quotations, draftInvoices, deliveries] = await Promise.all([
    can(qkUser, "qk:purchase:approve")
      ? listPurchaseOrders(tenant.id, { status: "pending" }).catch(() => [])
      : Promise.resolve([]),
    can(qkUser, "qk:quotation:read")
      ? listQuotations(tenant.id).catch(() => [])
      : Promise.resolve([]),
    can(qkUser, "qk:invoice:update")
      ? listInvoices(tenant.id, { status: "draft" }).catch(() => [])
      : Promise.resolve([]),
    can(qkUser, "qk:dispatch:read")
      ? listDeliveries(tenant.id).catch(() => [])
      : Promise.resolve([]),
  ]);

  for (const po of pendingPos.slice(0, 5)) {
    items.push({
      id: `po-${po.id}`,
      category: "Approval",
      title: `Purchase order ${po.poNo} pending approval`,
      detail: po.supplierName ? `Supplier: ${po.supplierName}` : "Requires purchase approval",
      href: "/dashboard/purchase/approvals",
      tone: "warning",
    });
  }

  for (const q of quotations.filter((x: any) => x.status === "draft" && !x.approvedAt).slice(0, 5)) {
    items.push({
      id: `qt-${q.id}`,
      category: "Approval",
      title: `Quotation ${q.quotationNo} awaiting approval`,
      detail: q.partyName ? `Customer: ${q.partyName}` : "Review margin & approve",
      href: `/dashboard/quotations/${q.id}`,
      tone: "warning",
    });
  }

  for (const inv of draftInvoices.slice(0, 5)) {
    items.push({
      id: `inv-${inv.id}`,
      category: "Billing",
      title: `Draft invoice ${inv.invoiceNo} ready to finalise`,
      detail: inv.partyName ? `Customer: ${inv.partyName}` : "Review & finalise",
      href: `/dashboard/billing/invoices/${inv.id}`,
      tone: "info",
    });
  }

  for (const del of deliveries.filter((d) => d.status === "pending").slice(0, 5)) {
    items.push({
      id: `del-${del.id}`,
      category: "Dispatch",
      title: `Delivery ${del.deliveryNo} pending dispatch`,
      detail: del.partyName ? `Customer: ${del.partyName}` : "Schedule dispatch",
      href: "/dashboard/billing/deliveries",
      tone: "info",
    });
  }

  return NextResponse.json({
    data: {
      count: items.length,
      items,
    },
  });
});
