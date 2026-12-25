"use client";

import { useEffect, useState } from "react";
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
  confidence: number;
  aiAvailable: boolean;
  note?: string;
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
}: {
  recordType: string;
  recordLabel: string;
  record: unknown;
  signals?: ContextSignal[];
}) {
  const [ctx, setCtx] = useState<ContextResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch("/api/ai/context", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recordType, record }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled) setCtx(j.data ?? null);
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
  }, [recordType, record]);

  const confidencePct = ctx ? Math.round(ctx.confidence * 100) : 0;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
          Selected record
        </p>
        <p className="text-base font-bold text-foreground">{recordLabel}</p>
      </div>

      {/* Context intelligence */}
      <div className="rounded-xl border border-primary/15 bg-primary/5 p-4">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="h-8 w-8 rounded-lg bg-brand-gradient grid place-items-center text-white shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground leading-none">Context intelligence</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {loading ? "Analyzing…" : ctx?.aiAvailable ? "Updated just now" : "AI unavailable"}
            </p>
          </div>
          {ctx?.aiAvailable && confidencePct > 0 && (
            <span className="ml-auto text-[10px] font-bold uppercase tracking-wide text-primary bg-primary/10 rounded-full px-2 py-0.5 shrink-0">
              {confidencePct}% confidence
            </span>
          )}
        </div>

        {loading ? (
          <div className="space-y-2">
            <div className="h-3 bg-muted rounded animate-pulse" />
            <div className="h-3 bg-muted rounded animate-pulse w-4/5" />
          </div>
        ) : ctx?.aiAvailable && ctx.summary ? (
          <p className="text-sm text-foreground/80 leading-relaxed">{ctx.summary}</p>
        ) : (
          <p className="text-xs text-muted-foreground leading-relaxed">
            {ctx?.note ?? "Connect a model endpoint (QK_AI_MODE) to see an AI summary."} The signals below
            are computed from live record data.
          </p>
        )}
      </div>

      {/* Connected signals */}
      {signals.length > 0 && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
            Connected signals
          </p>
          <div className="rounded-xl border border-border overflow-hidden divide-y divide-border">
            {signals.map((s) => {
              const Icon = s.icon ? ICON_MAP[s.icon] : undefined;
              return (
                <div key={s.label} className="flex items-center gap-3 p-3">
                  <div className={`h-7 w-7 rounded-md grid place-items-center shrink-0 ${TONE[s.tone ?? "neutral"]}`}>
                    {Icon ? <Icon className="h-4 w-4" /> : <span className="h-2 w-2 rounded-full bg-current" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">{s.label}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{s.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recommended action */}
      {ctx?.aiAvailable && ctx.recommendedAction && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-primary mb-2">
            <Sparkles className="h-3.5 w-3.5" /> Recommended action
          </div>
          <p className="text-xs text-foreground/80 leading-relaxed mb-3">{ctx.recommendedAction}</p>
          <button
            type="button"
            className="w-full h-8 rounded-lg border border-primary/40 bg-card text-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-primary/10 transition-colors"
            data-track="ai:apply-recommendation"
          >
            Apply recommendation <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <p className="text-[10px] text-muted-foreground/70 text-center leading-relaxed">
        AI suggestions may be inaccurate. Review before acting on operational decisions.
      </p>
    </div>
  );
}

