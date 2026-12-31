import type { ModuleManifest } from "@nimasu/types";
import { withTenant } from "@nimasu/qk-db";
import {
  qkEnquiries,
  qkEnquiryItems,
  qkQuotations,
  qkQuotationItems,
  qkFollowups,
  qkParties,
} from "@nimasu/qk-db";
import { and, eq, desc, count, sql, asc, isNull } from "drizzle-orm";
import { nextEnquiryNo, nextQuotationNo } from "./numbering";

export const qkEnquiryManifest: ModuleManifest = {
  id: "qk-enquiry",
  name: "Quickito: Enquiry & Quotation",
  version: "1.0.0",
  category: "vertical",
  dependsOn: [],
  navItems: [
    { id: "enquiries", label: "Enquiries", href: "/dashboard/enquiries", icon: "clipboard", requiredRole: "sales" },
    { id: "quotations", label: "Quotations", href: "/dashboard/quotations", icon: "file", requiredRole: "sales" },
    { id: "followups", label: "Follow-ups", href: "/dashboard/followups", icon: "calendar", requiredRole: "sales" },
  ],
  settingsTabs: [],
  webhookEvents: ["qk.enquiry.created", "qk.enquiry.status_changed", "qk.quotation.created", "qk.quotation.sent"],
  dbTables: ["qk_enquiries", "qk_enquiry_items", "qk_followups", "qk_quotations", "qk_quotation_items"],
};

// ── Enquiries ─────────────────────────────────────────────────────────────────
export async function listEnquiries(tenantId: string) {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({
        id: qkEnquiries.id,
        enquiryNo: qkEnquiries.enquiryNo,
        subject: qkEnquiries.subject,
        status: qkEnquiries.status,
        expectedValue: qkEnquiries.expectedValue,
        nextFollowUpAt: qkEnquiries.nextFollowUpAt,
        createdAt: qkEnquiries.createdAt,
        partyName: qkParties.name,
      })
      .from(qkEnquiries)
      .leftJoin(qkParties, eq(qkParties.id, qkEnquiries.partyId))
      .where(eq(qkEnquiries.tenantId, tenantId))
      .orderBy(desc(qkEnquiries.createdAt));
  });
}

export async function getEnquiry(tenantId: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const enquiry = await tx.query.qkEnquiries.findFirst({
      where: and(eq(qkEnquiries.tenantId, tenantId), eq(qkEnquiries.id, id)),
    });
    if (!enquiry) return null;
    const [items, followups] = await Promise.all([
      tx.query.qkEnquiryItems.findMany({ where: eq(qkEnquiryItems.enquiryId, id) }),
      tx.query.qkFollowups.findMany({ where: eq(qkFollowups.enquiryId, id), orderBy: desc(qkFollowups.createdAt) }),
    ]);
    return { enquiry, items, followups };
  });
}

// ── Party picker (customers) ────────────────────────────────────────────────
export interface PartyOption {
  id: string;
  name: string;
  stateCode: string | null;
}

export async function listPartyOptions(tenantId: string): Promise<PartyOption[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({ id: qkParties.id, name: qkParties.name, stateCode: qkParties.stateCode })
      .from(qkParties)
      .where(and(
        eq(qkParties.tenantId, tenantId),
        eq(qkParties.active, true),
        sql`${qkParties.kind} in ('customer','both')`
      ))
      .orderBy(asc(qkParties.name));
    const seen = new Set<string>();
    return rows.filter((r) => {
      const key = r.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });
}

// ── Enquiry mutations ───────────────────────────────────────────────────────
export interface CreateEnquiryInput {
  subject: string;
  partyId?: string | null;
  contactName?: string | null;
  details?: string | null;
  source?: string | null;
  meta?: Record<string, string> | null;
  expectedValue?: string | number | null;
  nextFollowUpAt?: string | Date | null;
  items?: { description: string; qty?: string | number; uom?: string | null; itemId?: string | null; meta?: Record<string, string> | null }[];
}

function toDate(v: string | Date | null | undefined): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toNumeric(v: string | number | null | undefined): string | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? String(n) : null;
}

export async function createEnquiry(tenantId: string, createdBy: string, input: CreateEnquiryInput) {
  if (!input.subject?.trim()) throw new Error("subject is required");
  return withTenant(tenantId, async (tx) => {
    const enquiryNo = await nextEnquiryNo(tx, tenantId);
    const [enquiry] = await tx
      .insert(qkEnquiries)
      .values({
        tenantId,
        enquiryNo,
        subject: input.subject.trim(),
        partyId: input.partyId ?? null,
        contactName: input.contactName ?? null,
        details: input.details ?? null,
        source: input.source ?? null,
        meta: input.meta ?? null,
        expectedValue: toNumeric(input.expectedValue),
        nextFollowUpAt: toDate(input.nextFollowUpAt),
        createdBy,
      })
      .returning();
    if (!enquiry) throw new Error("Failed to create enquiry");

    const items = (input.items ?? []).filter((it) => it.description?.trim());
    if (items.length > 0) {
      await tx.insert(qkEnquiryItems).values(
        items.map((it, i) => ({
          tenantId,
          enquiryId: enquiry.id,
          itemId: it.itemId ?? null,
          description: it.description.trim(),
          qty: toNumeric(it.qty) ?? "1",
          uom: it.uom ?? null,
          meta: it.meta ?? null,
          position: i,
        }))
      );
    }
    return enquiry;
  });
}

export type QkEnquiryStatus = "new" | "in_progress" | "quoted" | "won" | "lost";

export interface UpdateEnquiryInput {
  status?: QkEnquiryStatus;
  subject?: string;
  details?: string | null;
  partyId?: string | null;
  contactName?: string | null;
  expectedValue?: string | number | null;
  nextFollowUpAt?: string | Date | null;
}

export async function updateEnquiry(tenantId: string, id: string, patch: UpdateEnquiryInput) {
  return withTenant(tenantId, async (tx) => {
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.status !== undefined) set.status = patch.status;
    if (patch.subject !== undefined) set.subject = patch.subject.trim();
    if (patch.details !== undefined) set.details = patch.details ?? null;
    if (patch.partyId !== undefined) set.partyId = patch.partyId ?? null;
    if (patch.contactName !== undefined) set.contactName = patch.contactName ?? null;
    if (patch.expectedValue !== undefined) set.expectedValue = toNumeric(patch.expectedValue);
    if (patch.nextFollowUpAt !== undefined) set.nextFollowUpAt = toDate(patch.nextFollowUpAt);

    const [updated] = await tx
      .update(qkEnquiries)
      .set(set)
      .where(and(eq(qkEnquiries.tenantId, tenantId), eq(qkEnquiries.id, id)))
      .returning();
    if (!updated) throw new Error("Enquiry not found");
    return updated;
  });
}

// ── Follow-up mutations + inbox ─────────────────────────────────────────────
export interface AddFollowupInput {
  enquiryId: string;
  note: string;
  dueAt?: string | Date | null;
}

export async function addFollowup(tenantId: string, createdBy: string, input: AddFollowupInput) {
  if (!input.note?.trim()) throw new Error("note is required");
  return withTenant(tenantId, async (tx) => {
    const dueAt = toDate(input.dueAt);
    const [followup] = await tx
      .insert(qkFollowups)
      .values({ tenantId, enquiryId: input.enquiryId, note: input.note.trim(), dueAt, createdBy })
      .returning();
    if (!followup) throw new Error("Failed to add follow-up");

    // Keep the parent enquiry's nextFollowUpAt pointing at the soonest open due date.
    if (dueAt) {
      const parent = await tx.query.qkEnquiries.findFirst({
        where: and(eq(qkEnquiries.tenantId, tenantId), eq(qkEnquiries.id, input.enquiryId)),
        columns: { nextFollowUpAt: true },
      });
      if (!parent?.nextFollowUpAt || dueAt < parent.nextFollowUpAt) {
        await tx
          .update(qkEnquiries)
          .set({ nextFollowUpAt: dueAt, updatedAt: new Date() })
          .where(and(eq(qkEnquiries.tenantId, tenantId), eq(qkEnquiries.id, input.enquiryId)));
      }
    }
    return followup;
  });
}

export async function completeFollowup(tenantId: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const [done] = await tx
      .update(qkFollowups)
      .set({ doneAt: new Date() })
      .where(and(eq(qkFollowups.tenantId, tenantId), eq(qkFollowups.id, id)))
      .returning();
    if (!done) throw new Error("Follow-up not found");
    return done;
  });
}

export interface FollowupInboxRow {
  id: string;
  note: string;
  dueAt: Date | string | null;
  enquiryId: string;
  enquiryNo: string;
  subject: string;
  partyName: string | null;
}

// Open (not done) follow-ups with a due date, oldest-due first — the inbox source.
export async function listOpenFollowups(tenantId: string): Promise<FollowupInboxRow[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({
        id: qkFollowups.id,
        note: qkFollowups.note,
        dueAt: qkFollowups.dueAt,
        enquiryId: qkFollowups.enquiryId,
        enquiryNo: qkEnquiries.enquiryNo,
        subject: qkEnquiries.subject,
        partyName: qkParties.name,
      })
      .from(qkFollowups)
      .innerJoin(qkEnquiries, eq(qkEnquiries.id, qkFollowups.enquiryId))
      .leftJoin(qkParties, eq(qkParties.id, qkEnquiries.partyId))
      .where(and(
        eq(qkFollowups.tenantId, tenantId),
        isNull(qkFollowups.doneAt),
        sql`${qkFollowups.dueAt} is not null`
      ))
      .orderBy(asc(qkFollowups.dueAt));
  });
}

// ── Quotations ────────────────────────────────────────────────────────────────
export async function listQuotations(tenantId: string) {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({
        id: qkQuotations.id,
        quotationNo: qkQuotations.quotationNo,
        version: qkQuotations.version,
        status: qkQuotations.status,
        quoteDate: qkQuotations.quoteDate,
        validTill: qkQuotations.validTill,
        grandTotal: qkQuotations.grandTotal,
        partyName: qkParties.name,
      })
      .from(qkQuotations)
      .leftJoin(qkParties, eq(qkParties.id, qkQuotations.partyId))
      .where(eq(qkQuotations.tenantId, tenantId))
      .orderBy(desc(qkQuotations.createdAt));
  });
}

export async function getQuotation(tenantId: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const quotation = await tx.query.qkQuotations.findFirst({
      where: and(eq(qkQuotations.tenantId, tenantId), eq(qkQuotations.id, id)),
    });
    if (!quotation) return null;
    const [items, party] = await Promise.all([
      tx.query.qkQuotationItems.findMany({ where: eq(qkQuotationItems.quotationId, id) }),
      quotation.partyId
        ? tx.query.qkParties.findFirst({ where: eq(qkParties.id, quotation.partyId) })
        : Promise.resolve(null),
    ]);
    return { quotation, items, party: party ?? null };
  });
}

// ── Quotation mutations ─────────────────────────────────────────────────────
export interface QuotationLineInput {
  description: string;
  hsn?: string | null;
  qty: string | number;
  uom?: string | null;
  meta?: Record<string, string> | null;
  rate: string | number;
  taxRate?: string | number;
  itemId?: string | null;
}

export interface CreateQuotationInput {
  enquiryId?: string | null;
  partyId?: string | null;
  validTill?: string | Date | null;
  terms?: string | null;
  notes?: string | null;
  items: QuotationLineInput[];
}

// Totals are always computed server-side from line items — never trusted from the client.
function computeTotals(items: QuotationLineInput[]) {
  let subtotal = 0;
  let taxTotal = 0;
  for (const it of items) {
    const qty = Number(it.qty) || 0;
    const rate = Number(it.rate) || 0;
    const taxRate = Number(it.taxRate) || 0;
    const lineBase = qty * rate;
    subtotal += lineBase;
    taxTotal += lineBase * (taxRate / 100);
  }
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const sub = round2(subtotal);
  const tax = round2(taxTotal);
  return { subtotal: sub, taxTotal: tax, grandTotal: round2(sub + tax) };
}

export async function createQuotation(tenantId: string, createdBy: string, input: CreateQuotationInput) {
  const lines = (input.items ?? []).filter((it) => it.description?.trim());
  if (lines.length === 0) throw new Error("At least one line item is required");
  return withTenant(tenantId, async (tx) => {
    const quotationNo = await nextQuotationNo(tx, tenantId);
    const totals = computeTotals(lines);
    const [quotation] = await tx
      .insert(qkQuotations)
      .values({
        tenantId,
        quotationNo,
        version: 1,
        enquiryId: input.enquiryId ?? null,
        partyId: input.partyId ?? null,
        validTill: toDate(input.validTill),
        subtotal: String(totals.subtotal),
        taxTotal: String(totals.taxTotal),
        grandTotal: String(totals.grandTotal),
        terms: input.terms ?? DEFAULT_QUOTE_TERMS,
        notes: input.notes ?? null,
        createdBy,
      })
      .returning();
    if (!quotation) throw new Error("Failed to create quotation");

    await tx.insert(qkQuotationItems).values(
      lines.map((it, i) => ({
        tenantId,
        quotationId: quotation.id,
        itemId: it.itemId ?? null,
        description: it.description.trim(),
        hsn: it.hsn ?? null,
        qty: toNumeric(it.qty) ?? "1",
        uom: it.uom ?? null,
        rate: toNumeric(it.rate) ?? "0",
        taxRate: toNumeric(it.taxRate) ?? "0",
        position: i,
      }))
    );

    // Convert flow: mark the source enquiry as quoted.
    if (input.enquiryId) {
      await tx
        .update(qkEnquiries)
        .set({ status: "quoted", updatedAt: new Date() })
        .where(and(eq(qkEnquiries.tenantId, tenantId), eq(qkEnquiries.id, input.enquiryId)));
    }
    return quotation;
  });
}

export type QkQuotationStatus = "draft" | "sent" | "accepted" | "rejected" | "expired";

export async function updateQuotationStatus(tenantId: string, id: string, status: QkQuotationStatus) {
  return withTenant(tenantId, async (tx) => {
    if (status === "sent" || status === "accepted") {
      const q = await tx.query.qkQuotations.findFirst({ where: and(eq(qkQuotations.tenantId, tenantId), eq(qkQuotations.id, id)) });
      if (!q?.approvedAt) throw new Error("An owner or admin must approve this quotation first");
    }
    const [updated] = await tx
      .update(qkQuotations)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(qkQuotations.tenantId, tenantId), eq(qkQuotations.id, id)))
      .returning();
    if (!updated) throw new Error("Quotation not found");
    return updated;
  });
}

// ── Embedded analytics (metrics.ts equivalent, inline) ──────────────────────────
export interface QkEnquiryMetrics {
  total: number;
  byStatus: Record<string, number>;
  quotationCount: number;
  conversionRate: number; // won / total, %
  overdueFollowups: number;
  // Aging buckets for open follow-ups, by due date relative to now.
  followupBuckets: { soon: number; week: number; overdue: number };
}

export async function getEnquiryMetrics(tenantId: string): Promise<QkEnquiryMetrics> {
  return withTenant(tenantId, async (tx) => {
    const [statusRows, quoteCount, overdue, buckets] = await Promise.all([
      tx
        .select({ status: qkEnquiries.status, value: count() })
        .from(qkEnquiries)
        .where(eq(qkEnquiries.tenantId, tenantId))
        .groupBy(qkEnquiries.status),
      tx.select({ value: count() }).from(qkQuotations).where(eq(qkQuotations.tenantId, tenantId)),
      tx
        .select({ value: count() })
        .from(qkFollowups)
        .where(and(
          eq(qkFollowups.tenantId, tenantId),
          sql`${qkFollowups.doneAt} is null`,
          sql`${qkFollowups.dueAt} < now()`
        )),
      // Open follow-ups bucketed by due date: overdue (past), soon (< 3d), week (3–7d).
      tx
        .select({
          bucket: sql<string>`case
            when ${qkFollowups.dueAt} < now() then 'overdue'
            when ${qkFollowups.dueAt} < now() + interval '3 days' then 'soon'
            when ${qkFollowups.dueAt} < now() + interval '7 days' then 'week'
            else 'later'
          end`.as("bucket"),
          value: count(),
        })
        .from(qkFollowups)
        .where(and(
          eq(qkFollowups.tenantId, tenantId),
          isNull(qkFollowups.doneAt),
          sql`${qkFollowups.dueAt} is not null`
        ))
        .groupBy(sql`1`),
    ]);

    const byStatus: Record<string, number> = {};
    let total = 0;
    let won = 0;
    for (const r of statusRows) {
      byStatus[r.status] = r.value;
      total += r.value;
      if (r.status === "won") won = r.value;
    }

    const followupBuckets = { soon: 0, week: 0, overdue: 0 };
    for (const b of buckets) {
      if (b.bucket === "soon") followupBuckets.soon = b.value;
      else if (b.bucket === "week") followupBuckets.week = b.value;
      else if (b.bucket === "overdue") followupBuckets.overdue = b.value;
    }

    return {
      total,
      byStatus,
      quotationCount: quoteCount[0]?.value ?? 0,
      conversionRate: total > 0 ? Math.round((won / total) * 100) : 0,
      overdueFollowups: overdue[0]?.value ?? 0,
      followupBuckets,
    };
  });
}


export async function replaceEnquiryLines(tenantId: string, enquiryId: string, input: { description: string; qty: string; uom: string; itemId?: string | null; meta?: Record<string, string> | null }[]) {
  const lines = input.filter((l) => l.description.trim());
  if (lines.some((l) => !(Number(l.qty) > 0))) throw new Error("Quantity must be above zero");
  return withTenant(tenantId, async (tx) => {
    const found = await tx.query.qkEnquiries.findFirst({ where: and(eq(qkEnquiries.tenantId, tenantId), eq(qkEnquiries.id, enquiryId)) });
    if (!found) throw new Error("Enquiry not found");
    await tx.delete(qkEnquiryItems).where(and(eq(qkEnquiryItems.tenantId, tenantId), eq(qkEnquiryItems.enquiryId, enquiryId)));
    if (lines.length) await tx.insert(qkEnquiryItems).values(lines.map((l, position) => ({
      tenantId, enquiryId, position, itemId: l.itemId ?? null, description: l.description.trim(), qty: String(l.qty), uom: l.uom || null, meta: l.meta ?? null,
    })));
  });
}

export async function approveQuotation(tenantId: string, id: string, userId: string) {
  return withTenant(tenantId, (tx) => tx.update(qkQuotations).set({ approvedBy: userId, approvedAt: new Date() })
    .where(and(eq(qkQuotations.tenantId, tenantId), eq(qkQuotations.id, id), eq(qkQuotations.status, "draft"))));
}

export async function replaceQuotationLines(tenantId: string, id: string, input: { description: string; qty: string; uom: string; rate: string; taxRate: string; itemId?: string | null; hsn?: string | null }[]) {
  const lines = input.filter((l) => l.description.trim());
  if (!lines.length || lines.some((l) => !(Number(l.qty) > 0) || !(Number(l.rate) >= 0) || !(Number(l.taxRate) >= 0))) throw new Error("Check description, quantity, rate and tax");
  return withTenant(tenantId, async (tx) => {
    const where = and(eq(qkQuotations.tenantId, tenantId), eq(qkQuotations.id, id));
    if ((await tx.query.qkQuotations.findFirst({ where }))?.status !== "draft") throw new Error("Only draft quotations can be edited");
    await tx.delete(qkQuotationItems).where(and(eq(qkQuotationItems.tenantId, tenantId), eq(qkQuotationItems.quotationId, id)));
    await tx.insert(qkQuotationItems).values(lines.map((l, position) => ({ tenantId, quotationId: id, position, itemId: l.itemId ?? null, hsn: l.hsn ?? null,
      description: l.description.trim(), uom: l.uom || null, qty: String(l.qty), rate: String(l.rate), taxRate: String(l.taxRate) })));
    const sub = lines.reduce((s, l) => s + Number(l.qty) * Number(l.rate), 0);
    const tax = lines.reduce((s, l) => s + (Number(l.qty) * Number(l.rate) * Number(l.taxRate)) / 100, 0);
    await tx.update(qkQuotations).set({ subtotal: sub.toFixed(2), taxTotal: tax.toFixed(2), grandTotal: (sub + tax).toFixed(2), approvedBy: null, approvedAt: null, updatedAt: new Date() }).where(where);
  });
}

export const DEFAULT_QUOTE_TERMS = `1. Prices are valid for 30 days from the quotation date.
2. Taxes are charged as applicable.
3. Payment: 50% advance, balance before dispatch.
4. Delivery timelines start from order confirmation and advance receipt.
5. Freight and insurance are extra unless stated.`;

export async function updateQuotationTerms(tenantId: string, id: string, terms: string) {
  return withTenant(tenantId, (tx) => tx.update(qkQuotations).set({ terms, approvedBy: null, approvedAt: null, updatedAt: new Date() })
    .where(and(eq(qkQuotations.tenantId, tenantId), eq(qkQuotations.id, id), eq(qkQuotations.status, "draft"))));
}

export async function setQuotationHeader(tenantId: string, id: string, quoteDate: string, meta: Record<string, string>) {
  await withTenant(tenantId, (tx) => tx.update(qkQuotations).set({ ...(quoteDate ? { quoteDate: new Date(quoteDate) } : {}), meta }).where(and(eq(qkQuotations.tenantId, tenantId), eq(qkQuotations.id, id))));
}

export async function addCustomer(tenantId: string, name: string) {
  const [party] = await withTenant(tenantId, (tx) => tx.insert(qkParties).values({ tenantId, kind: "customer", name }).returning({ id: qkParties.id }));
  return party!.id;
}
