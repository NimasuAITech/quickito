"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  ArrowRight,
  Package,
  AlertTriangle,
  History,
  Activity,
  IndianRupee,
  CalendarClock,
  Truck,
  ClipboardCheck,
  CheckCircle2,
  Workflow,
  Layers,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAiGatewayEnabled } from "./ai-gateway-context";

// Signals cross the Server→Client boundary, so `icon` must be a serializable
// string key — not a component. The panel maps the key to a lucide icon below.
export type SignalIcon =
  | "package"
  | "alert"
  | "history"
  | "activity"
  | "rupee"
  | "calendar"
  | "truck"
  | "clipboard-check"
  | "check"
  | "workflow"
  | "layers";

const ICON_MAP: Record<SignalIcon, LucideIcon> = {
  package: Package,
  alert: AlertTriangle,
  history: History,
  activity: Activity,
  rupee: IndianRupee,
  calendar: CalendarClock,
  truck: Truck,
  "clipboard-check": ClipboardCheck,
  check: CheckCircle2,
  workflow: Workflow,
  layers: Layers,
};

export interface ContextSignal {
  label: string;
  detail: string;
  icon?: SignalIcon;
  tone?: "neutral" | "success" | "warning" | "danger";
}

interface ContextResponse {
  summary: string | null;
  recommendedAction: string | null;
  actionUrl?: string | null;
  confidence: number;
  aiAvailable: boolean;
  note?: string;
}

function resolveActionUrl(recordType: string, record: unknown, recommendedAction?: string | null): string | null {
  const rec = (record && typeof record === "object" ? record : {}) as Record<string, unknown>;
  const id = typeof rec.id === "string" ? rec.id : "";
  const status = typeof rec.status === "string" ? rec.status.toLowerCase() : "";
  const text = (recommendedAction ?? "").toLowerCase();

  if (recordType === "sales_inquiry" && id) {
    if (text.includes("quote") || text.includes("quotation") || status !== "lost") {
      return `/dashboard/quotations/new?enquiryId=${encodeURIComponent(id)}`;
    }
  }
  if (recordType === "quotation" && id) {
    if (status === "accepted" || text.includes("sales order") || text.includes("convert")) {
      return `/dashboard/sales-orders/new?quotationId=${encodeURIComponent(id)}`;
    }
  }
  if (recordType === "sales_order" && id) {
    if (text.includes("invoice")) return `/dashboard/billing/invoices/new?soId=${encodeURIComponent(id)}`;
    if (text.includes("dispatch")) return "/dashboard/billing/dispatches/new";
    if (text.includes("deliver") || status === "ready" || status === "confirmed" || status === "in_production") {
      return `/dashboard/billing/deliveries/new?soId=${encodeURIComponent(id)}`;
    }
  }
  if (recordType === "purchase_order" && id) {
    if (text.includes("receive") || text.includes("grn") || status === "approved" || status === "partially_received") {
      return `/dashboard/purchase/grn?poId=${encodeURIComponent(id)}`;
    }
  }
  if (recordType === "inventory_item") {
    if (text.includes("purchase") || text.includes("reorder")) return "/dashboard/purchase/requests";
    return "/dashboard/inventory/movements";
  }
  return null;
}

const TONE: Record<NonNullable<ContextSignal["tone"]>, string> = {
  neutral: "bg-muted text-muted-foreground",
  success: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  warning: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  danger: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
};

/**
 * Right-hand AI context panel for a record page. Renders an AI-generated
 * summary + confidence + recommended action (via /api/ai/context) alongside
 * rule-based "connected signals" computed by the caller. Signals always render;
 * the AI section degrades to a muted note when no model is configured.
 */
export function AIContextPanel({
  recordType,
  recordLabel,
  record,
  signals = [],
  onApply,
}: {
  recordType: string;
  recordLabel: string;
  record: unknown;
  signals?: ContextSignal[];
  onApply?: (recommendedAction: string) => Promise<void> | void;
}) {
  const router = useRouter();
  const aiEnabled = useAiGatewayEnabled();
  const [ctx, setCtx] = useState<ContextResponse | null>(null);
  const [loading, setLoading] = useState(aiEnabled);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!aiEnabled) {
      setLoading(false);
      setCtx(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch("/api/ai/context", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recordType, record }),
    })
      .then(async (r) => {
        const j = (await r.json().catch(() => ({}))) as { data?: ContextResponse; error?: string };
        if (!cancelled) {
          if (j.data) {
            setCtx(j.data);
          } else {
            setCtx({
              summary: null,
              recommendedAction: null,
              confidence: 0,
              aiAvailable: false,
              note: j.error ?? `AI request failed (${r.status}).`,
            });
          }
        }
      })
      .catch(() => {
        if (!cancelled) setCtx({ summary: null, recommendedAction: null, confidence: 0, aiAvailable: false });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [aiEnabled, recordType, record]);

  if (!aiEnabled && signals.length === 0) return null;

  const confidencePct = ctx ? Math.round(ctx.confidence * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="pb-3 border-b border-border/70">
        <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#89938e] dark:text-muted-foreground mb-1">
          Selected record
        </p>
        <p className="text-[14px] font-bold text-foreground">{recordLabel}</p>
      </div>

      {/* Context intelligence — rendered only when ai-gateway is enabled */}
      {aiEnabled && (
      <div className="space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="qk-spark-box h-[30px] w-[30px] rounded-[7px] grid place-items-center text-white shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11.5px] font-bold text-foreground leading-none">Context intelligence</p>
            <p className="text-[9.5px] text-muted-foreground mt-1">
              {loading ? "Analyzing…" : ctx?.aiAvailable ? "Updated just now" : "AI unavailable"}
            </p>
          </div>
        </div>

        <div className="qk-ai-summary rounded-[8px] p-3.5">
          {ctx?.aiAvailable && confidencePct > 0 && (
            <span className="inline-block mb-2 text-[8.5px] font-bold uppercase tracking-[0.04em] text-[#6258a8] dark:text-indigo-200 bg-[#e8e5f7] dark:bg-indigo-500/25 rounded-full px-2 py-0.5">
              {confidencePct}% confidence
            </span>
          )}
          {loading ? (
            <div className="space-y-2">
              <div className="h-3 bg-muted rounded animate-pulse" />
              <div className="h-3 bg-muted rounded animate-pulse w-4/5" />
            </div>
          ) : ctx?.aiAvailable && ctx.summary ? (
            <p className="text-[11px] text-[#68677a] dark:text-foreground/80 leading-relaxed">{ctx.summary}</p>
          ) : (
            <p className="text-[11px] text-[#68677a] dark:text-muted-foreground leading-relaxed">
              {ctx?.note ?? "Connect a model endpoint (QK_AI_MODE) to see an AI summary."} The signals below
              are computed from live record data.
            </p>
          )}
        </div>
      </div>
      )}

      {/* Connected signals */}
      {signals.length > 0 && (
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.06em] text-[#78837e] dark:text-muted-foreground mb-2">
            Connected signals
          </p>
          <div className="rounded-[8px] border border-border/80 bg-white/70 dark:bg-card/60 overflow-hidden divide-y divide-border/60">
            {signals.map((s) => {
              const Icon = s.icon ? ICON_MAP[s.icon] : undefined;
              return (
                <div key={s.label} className="flex items-center gap-2.5 p-2.5 min-h-[52px]">
                  <div className={`h-7 w-7 rounded-[6px] grid place-items-center shrink-0 ${TONE[s.tone ?? "neutral"]}`}>
                    {Icon ? <Icon className="h-[15px] w-[15px]" /> : <span className="h-2 w-2 rounded-full bg-current" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-semibold text-foreground">{s.label}</p>
                    <p className="text-[9.5px] text-muted-foreground truncate mt-0.5">{s.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recommended action */}
      {ctx?.aiAvailable && ctx.recommendedAction && (
        <div className="qk-ai-recommendation rounded-[8px] p-3.5">
          <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.06em] text-[#08775b] dark:text-emerald-300 mb-2">
            <Sparkles className="h-3.5 w-3.5" /> Recommended action
          </div>
          <p className="text-[11px] text-[#53685e] dark:text-foreground/80 leading-relaxed mb-3">{ctx.recommendedAction}</p>
          <button
            type="button"
            disabled={applying}
            onClick={async () => {
              if (!ctx.recommendedAction) return;
              setApplying(true);
              try {
                if (onApply) {
                  await onApply(ctx.recommendedAction);
                  return;
                }
                const resolvedUrl = resolveActionUrl(recordType, record, ctx.recommendedAction);
                const rawModelUrl = ctx.actionUrl && ctx.actionUrl.startsWith("/dashboard/") ? ctx.actionUrl : null;
                const idParamMatch = rawModelUrl?.match(/(?:quotationId|enquiryId|soId|poId)=([^&]+)/i);
                const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
                const modelUrl = rawModelUrl && (!idParamMatch || UUID_RE.test(decodeURIComponent(idParamMatch[1]!))) ? rawModelUrl : null;
                const targetUrl = resolvedUrl ?? modelUrl;
                if (targetUrl) {
                  router.push(targetUrl);
                  return;
                }
                const actionTarget = document.querySelector("main header, main [data-track], main button") as HTMLElement | null;
                if (actionTarget) {
                  actionTarget.scrollIntoView({ behavior: "smooth", block: "center" });
                  actionTarget.focus?.();
                }
              } finally {
                setApplying(false);
              }
            }}
            className="w-full h-[30px] rounded-[5px] border border-[#a6cdbb] dark:border-emerald-500/40 bg-white dark:bg-card text-[#08775b] dark:text-emerald-300 text-[10px] font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#e4f8f0]/60 dark:hover:bg-emerald-500/10 transition-colors disabled:opacity-60"
            data-track="ai:apply-recommendation"
          >
            {applying ? "Applying…" : "Apply recommendation"} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <p className="text-[9px] text-[#9aa29e] dark:text-muted-foreground/70 text-center leading-relaxed px-3">
        AI suggestions may be inaccurate. Review operational impact before applying.
      </p>
    </div>
  );
}

