import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { callModel, safeParseCandidate, type ExtractionSchema } from "@nimasu/qk-shared";
import { withTenant, qkEnquiries, qkQuotations, qkSalesOrders, qkPurchaseOrders, qkInvoices } from "@nimasu/qk-db";
import { desc, eq, inArray } from "drizzle-orm";
import { withApiGuard } from "@/lib/api-handler";

export const runtime = "nodejs";
export const maxDuration = 300;

const INSIGHT_SCHEMA: ExtractionSchema = {
  label: "workspace insight",
  saveable: false,
  fields: [
    { key: "title", label: "Title", type: "string", required: true },
    { key: "message", label: "Message", type: "string", required: true },
    { key: "actionLabel", label: "Action label", type: "string" },
    { key: "targetHref", label: "Target path", type: "string" },
    { key: "actions", label: "Actions", type: "array" },
  ],
};

const MODULE_FRAMING: Record<string, string> = {
  home: "Manufacturing ERP Home dashboard. Prioritize concrete next actions tailored to the signed-in user's role (owner/admin/factory_admin/sales/purchase/store/production/accounts) using the live pending records.",
  enquiries: "Sales inquiries pipeline (new, in_progress, quoted, won, lost). Highlight overdue follow-ups, unquoted leads, or high-value inquiries needing attention.",
  quotations: "Customer quotations (draft, sent, accepted, rejected, expired). Highlight quotes pending approval, expiring soon, or ready to convert to sales orders.",
  sales_orders: "Sales orders fulfillment (draft, confirmed, in_production, ready, dispatched, closed). Highlight orders due soon, awaiting dispatch, or ready to invoice.",
  invoices: "Customer tax invoices (draft, finalised, paid, cancelled). Highlight unpaid/outstanding invoices or drafts ready to finalise.",
  deliveries: "Delivery notes / challans. Highlight pending or in-transit deliveries.",
  dispatches: "Dispatches & transport. Highlight scheduled or in-transit dispatches.",
  bom: "Bill of Materials (draft, published). Highlight draft BOMs ready to publish or high-cost assemblies.",
  inventory: "Stock & warehouse inventory. Highlight low-stock items at or below reorder level or high-value stock.",
  purchase_requests: "Purchase requisitions (draft, submitted, approved, converted). Highlight submitted PRs awaiting approval or approved PRs ready to convert to PO.",
  purchase_orders: "Purchase orders (draft, pending, approved, partially_received, received). Highlight POs pending approval or awaiting goods receipt.",
};

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser, tenantUser }] = await Promise.all([requireTenantContext(), requireSession()]);

  if (!tenant.activeModules.includes("ai-gateway")) {
    return NextResponse.json({ data: { aiAvailable: false } });
  }

  const body = (await req.json()) as { moduleKey?: string; snapshot?: unknown };
  const moduleKey = body.moduleKey ?? "workspace";
  let snapshot = body.snapshot ?? {};
  const framing = MODULE_FRAMING[moduleKey] ?? "Manufacturing ERP module records.";

  if (moduleKey === "home") {
    const liveHome = await withTenant(tenant.id, async (tx) => {
      const [enquiries, quotations, salesOrders, purchaseOrders, invoices] = await Promise.all([
        tx.select({ id: qkEnquiries.id, no: qkEnquiries.enquiryNo, status: qkEnquiries.status })
          .from(qkEnquiries)
          .where(inArray(qkEnquiries.status, ["new", "in_progress"]))
          .orderBy(desc(qkEnquiries.createdAt))
          .limit(5),
        tx.select({ id: qkQuotations.id, no: qkQuotations.quotationNo, status: qkQuotations.status })
          .from(qkQuotations)
          .where(inArray(qkQuotations.status, ["draft", "sent", "accepted"]))
          .orderBy(desc(qkQuotations.createdAt))
          .limit(5),
        tx.select({ id: qkSalesOrders.id, no: qkSalesOrders.soNo, status: qkSalesOrders.status })
          .from(qkSalesOrders)
          .where(inArray(qkSalesOrders.status, ["draft", "confirmed", "in_production", "ready"]))
          .orderBy(desc(qkSalesOrders.createdAt))
          .limit(5),
        tx.select({ id: qkPurchaseOrders.id, no: qkPurchaseOrders.poNo, status: qkPurchaseOrders.status })
          .from(qkPurchaseOrders)
          .where(inArray(qkPurchaseOrders.status, ["draft", "pending", "approved"]))
          .orderBy(desc(qkPurchaseOrders.createdAt))
          .limit(5),
        tx.select({ id: qkInvoices.id, no: qkInvoices.invoiceNo, status: qkInvoices.status })
          .from(qkInvoices)
          .where(eq(qkInvoices.status, "draft"))
          .orderBy(desc(qkInvoices.createdAt))
          .limit(5),
      ]);
      return { enquiries, quotations, salesOrders, purchaseOrders, invoices };
    }).catch(() => null);

    snapshot = {
      tenantRole: tenantUser.tenantRole,
      qkRoles: qkUser.qkRoles,
      baseSetup: snapshot,
      ...(liveHome ? { pendingWork: liveHome } : {}),
    };
  }

  const extraHomeInstruction = moduleKey === "home"
    ? ' Also include "actions": up to 3 objects [{"label": string, "detail": string, "href": string}] tailored to the user\'s role (e.g. /dashboard/quotations/<id>, /dashboard/sales-orders/<id>, /dashboard/purchase/orders/<id>, /dashboard/billing/invoices/<id>).'
    : "";

  const messages = [
    {
      role: "system" as const,
      content:
        "You are an operations analyst for a manufacturing ERP. " +
        framing +
        " Given the compact workspace snapshot (including record ids and numbers), identify the single most actionable insight right now. " +
        'Return ONLY JSON: {"title": string, "message": string, "actionLabel": string, "targetHref": string | null}. ' +
        "Keep title to 3-6 words, message to 1 concise sentence referencing specific record numbers if present, actionLabel like 'Review suggestion', and targetHref as a /dashboard/... path if an item id is in the snapshot (or null)." +
        extraHomeInstruction +
        " No markdown.",
    },
    {
      role: "user" as const,
      content: `Module: ${moduleKey}\nSnapshot:\n${JSON.stringify(snapshot).slice(0, 4000)}`,
    },
  ];

  const aiCfg = ((tenant.metadata as Record<string, unknown> | undefined)?.aiConfig ?? {}) as {
    baseUrl?: string;
    model?: string;
    apiKey?: string;
  };

  const result = await callModel(messages, {
    tenantId: tenant.id,
    moduleId: "qk-ai-insight",
    userId: qkUser.id,
    baseUrl: aiCfg.baseUrl,
    model: aiCfg.model,
    apiKey: aiCfg.apiKey,
    temperature: 0.2,
  });

  if (!result.aiAvailable) {
    return NextResponse.json({ data: { aiAvailable: false, note: result.note } });
  }

  const { fields } = safeParseCandidate(result.content, INSIGHT_SCHEMA);
  const rawHref = typeof fields.targetHref === "string" ? fields.targetHref.trim() : "";
  const safeHref = rawHref.startsWith("/dashboard/") ? rawHref : null;
  const rawActions = Array.isArray(fields.actions) ? fields.actions : [];
  const actions = rawActions
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === "object"))
    .slice(0, 3)
    .map((a) => ({
      label: String(a.label ?? "Action"),
      detail: typeof a.detail === "string" ? a.detail : undefined,
      href: typeof a.href === "string" && a.href.startsWith("/dashboard/") ? a.href : undefined,
    }));

  return NextResponse.json({
    data: {
      aiAvailable: Boolean(fields.message),
      title: (fields.title as string) || "Workspace insight",
      message: (fields.message as string) || null,
      actionLabel: (fields.actionLabel as string) || "Review suggestion",
      targetHref: safeHref,
      ...(actions.length > 0 ? { actions } : {}),
    },
  });
}, { noTimeout: true });
