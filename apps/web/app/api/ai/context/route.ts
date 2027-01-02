import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { callModel, safeParseCandidate, type ExtractionSchema } from "@nimasu/qk-shared";
import { withApiGuard } from "@/lib/api-handler";

export const runtime = "nodejs";
export const maxDuration = 300;

const CONTEXT_SCHEMA: ExtractionSchema = {
  label: "record context",
  saveable: false,
  fields: [
    { key: "summary", label: "Summary", type: "string", required: true },
    { key: "recommendedAction", label: "Recommended action", type: "string" },
    { key: "actionUrl", label: "Action URL", type: "string" },
  ],
};

const RECORD_FRAMING: Record<string, string> = {
  sales_inquiry:
    "This is a customer sales inquiry in the qualification pipeline (new → in_progress → quoted → won/lost). Focus on response SLA, follow-up aging, and whether it's ready to quote.",
  quotation:
    "This is a customer quotation (draft → sent → accepted/rejected/expired). Focus on validity window, conversion likelihood, and whether to follow up or convert to a sales order.",
  sales_order:
    "This is a sales order moving through fulfillment (draft → confirmed → in_production → ready → dispatched → closed). Focus on fulfillment stage, dispatch timing, and any blockers.",
  bom:
    "This is a bill of materials (draft → published) with a cost roll-up. Focus on cost, component completeness, and readiness to publish.",
  purchase_order:
    "This is a purchase order (draft → pending → approved → partially_received → received). Focus on approval status, supplier, and goods receipt progress.",
  inventory_item:
    "This is a stocked item's position across warehouses. Focus on reorder risk, availability, and movement velocity.",
};

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);

  if (!tenant.activeModules.includes("ai-gateway")) {
    return NextResponse.json({
      data: {
        summary: null,
        recommendedAction: null,
        confidence: 0,
        aiAvailable: false,
        note: "AI Gateway module is not enabled.",
      },
    });
  }

  const body = (await req.json()) as { recordType?: string; record?: unknown };
  const recordType = body.recordType ?? "record";
  const record = body.record ?? {};
  const framing = RECORD_FRAMING[recordType] ?? "This is a manufacturing ERP record.";

  const messages = [
    {
      role: "system" as const,
      content:
        "You are an operations analyst for a manufacturing ERP. " +
        framing +
        " Given the record's data, write a one-sentence status summary and one concrete, stage-appropriate recommended next action. " +
        'Return ONLY JSON: {"summary": string, "recommendedAction": string, "actionUrl": string | null}. ' +
        "If the next step opens a create screen (e.g. /dashboard/quotations/new?enquiryId=<id>, /dashboard/sales-orders/new?quotationId=<id>, /dashboard/billing/invoices/new?soId=<id>, /dashboard/billing/deliveries/new?soId=<id>, /dashboard/purchase/grn?poId=<id>), set actionUrl; otherwise null. No markdown, no prose outside the JSON.",
    },
    {
      role: "user" as const,
      content: `Record type: ${recordType}\nRecord data (JSON):\n${JSON.stringify(record).slice(0, 4000)}`,
    },
  ];

  const aiCfg = ((tenant.metadata as Record<string, unknown> | undefined)?.aiConfig ?? {}) as {
    baseUrl?: string;
    model?: string;
    apiKey?: string;
  };

  const result = await callModel(messages, {
    tenantId: tenant.id,
    moduleId: "qk-ai-context",
    userId: qkUser.id,
    baseUrl: aiCfg.baseUrl,
    model: aiCfg.model,
    apiKey: aiCfg.apiKey,
    temperature: 0.2,
  });

  if (!result.aiAvailable) {
    return NextResponse.json({
      data: { summary: null, recommendedAction: null, confidence: 0, aiAvailable: false, note: result.note ?? "AI model unavailable." },
    });
  }

  const { fields } = safeParseCandidate(result.content, CONTEXT_SCHEMA);
  const recId = (record && typeof record === "object" && "id" in record && typeof (record as { id?: unknown }).id === "string")
    ? (record as { id: string }).id
    : null;
  const rawUrl = typeof fields.actionUrl === "string" ? fields.actionUrl.trim() : "";
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let actionUrl: string | null = rawUrl.startsWith("/dashboard/") ? rawUrl : null;
  if (actionUrl && recId && UUID_RE.test(recId)) {
    actionUrl = actionUrl.replace(/(quotationId|enquiryId|soId|poId)=([^&]+)/i, `$1=${encodeURIComponent(recId)}`);
  }
  return NextResponse.json({
    data: {
      summary: (fields.summary as string) ?? null,
      recommendedAction: (fields.recommendedAction as string) ?? null,
      actionUrl,
      confidence: fields.summary ? 0.8 : 0,
      aiAvailable: true,
    },
  });
}, { noTimeout: true });

