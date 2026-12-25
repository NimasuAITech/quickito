import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { withTenant, qkEnquiries, qkQuotations, qkSalesOrders, qkInvoices, qkParties, qkItems } from "@nimasu/qk-db";
import { withApiGuard } from "@/lib/api-handler";
import { ilike, eq, or, and } from "drizzle-orm";

export interface SearchResult {
  kind: "enquiry" | "quotation" | "sales_order" | "invoice" | "party" | "item";
  id: string;
  label: string;
  sub?: string;
  href: string;
}

export const GET = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:enquiry:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ results: [] });

  const pattern = `%${q}%`;

  const [enquiries, quotations, salesOrders, invoices, parties, items] = await withTenant(
    tenant.id,
    async (tx) => {
      return Promise.all([
        tx
          .select({ id: qkEnquiries.id, enquiryNo: qkEnquiries.enquiryNo, subject: qkEnquiries.subject })
          .from(qkEnquiries)
          .where(and(eq(qkEnquiries.tenantId, tenant.id), or(ilike(qkEnquiries.enquiryNo, pattern), ilike(qkEnquiries.subject, pattern))))
          .limit(5),
        tx
          .select({ id: qkQuotations.id, quotationNo: qkQuotations.quotationNo, notes: qkQuotations.notes })
          .from(qkQuotations)
          .where(and(eq(qkQuotations.tenantId, tenant.id), ilike(qkQuotations.quotationNo, pattern)))
          .limit(5),
        tx
          .select({ id: qkSalesOrders.id, soNo: qkSalesOrders.soNo })
          .from(qkSalesOrders)
          .where(and(eq(qkSalesOrders.tenantId, tenant.id), ilike(qkSalesOrders.soNo, pattern)))
          .limit(5),
        tx
          .select({ id: qkInvoices.id, invoiceNo: qkInvoices.invoiceNo })
          .from(qkInvoices)
          .where(and(eq(qkInvoices.tenantId, tenant.id), ilike(qkInvoices.invoiceNo, pattern)))
          .limit(5),
        tx
          .select({ id: qkParties.id, name: qkParties.name, kind: qkParties.kind })
          .from(qkParties)
          .where(and(eq(qkParties.tenantId, tenant.id), ilike(qkParties.name, pattern)))
          .limit(5),
        tx
          .select({ id: qkItems.id, name: qkItems.name, code: qkItems.code })
          .from(qkItems)
          .where(and(eq(qkItems.tenantId, tenant.id), or(ilike(qkItems.name, pattern), ilike(qkItems.code, pattern))))
          .limit(5),
      ]);
    }
  );

  const results: SearchResult[] = [
    ...enquiries.map((e) => ({ kind: "enquiry" as const, id: e.id, label: e.subject ?? e.enquiryNo, ...(e.enquiryNo ? { sub: e.enquiryNo } : {}), href: `/dashboard/enquiries/${e.id}` })),
    ...quotations.map((q) => ({ kind: "quotation" as const, id: q.id, label: q.quotationNo, href: `/dashboard/quotations/${q.id}` })),
    ...salesOrders.map((s) => ({ kind: "sales_order" as const, id: s.id, label: s.soNo, href: `/dashboard/sales-orders/${s.id}` })),
    ...invoices.map((i) => ({ kind: "invoice" as const, id: i.id, label: i.invoiceNo, href: `/dashboard/billing/invoices/${i.id}` })),
    ...parties.map((p) => ({ kind: "party" as const, id: p.id, label: p.name, ...(p.kind ? { sub: p.kind } : {}), href: `/dashboard/parties/${p.id}` })),
    ...items.map((i) => ({ kind: "item" as const, id: i.id, label: i.name, ...(i.code ? { sub: i.code } : {}), href: `/dashboard/inventory/${i.id}` })),
  ];

  return NextResponse.json({ results });
});

