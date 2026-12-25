import { and, eq, like as likeOp, desc } from "drizzle-orm";
import { qkEnquiries, qkQuotations } from "@nimasu/qk-db";

// Document numbers are per-tenant, per-year sequences: ENQ-YYYY-NNN / QT-YYYY-NNN.
// Computed inside an existing withTenant tx so RLS + the explicit tenantId filter
// scope the lookup to this tenant. The unique constraints on (tenantId, enquiryNo)
// and (tenantId, quotationNo, version) are the real backstop against races.

type AnyTx = {
  select: (...args: any[]) => any;
};

function seqFrom(no: string | null | undefined): number {
  if (!no) return 0;
  const n = Number(no.split("-")[2]);
  return Number.isFinite(n) ? n : 0;
}

export async function nextEnquiryNo(tx: AnyTx, tenantId: string): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `ENQ-${year}-`;
  const rows = await tx
    .select({ no: qkEnquiries.enquiryNo })
    .from(qkEnquiries)
    .where(and(eq(qkEnquiries.tenantId, tenantId), likeOp(qkEnquiries.enquiryNo, `${prefix}%`)))
    .orderBy(desc(qkEnquiries.enquiryNo))
    .limit(1);
  const next = seqFrom(rows[0]?.no) + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

export async function nextQuotationNo(tx: AnyTx, tenantId: string): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `QT-${year}-`;
  const rows = await tx
    .select({ no: qkQuotations.quotationNo })
    .from(qkQuotations)
    .where(and(eq(qkQuotations.tenantId, tenantId), likeOp(qkQuotations.quotationNo, `${prefix}%`)))
    .orderBy(desc(qkQuotations.quotationNo))
    .limit(1);
  const next = seqFrom(rows[0]?.no) + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

