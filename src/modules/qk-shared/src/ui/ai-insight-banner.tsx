"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Sparkles, X } from "lucide-react";
import { useAiGatewayEnabled } from "./ai-gateway-context";

interface InsightAction {
  label: string;
  detail?: string;
  href?: string;
}

interface InsightData {
  aiAvailable: boolean;
  title?: string;
  message?: string | null;
  actionLabel?: string;
  targetHref?: string | null;
  actions?: InsightAction[];
}

/**
 * Non-blocking AI insight banner for module main list pages.
 * Renders nothing while loading or when ai-gateway is disabled, and appears
 * asynchronously once the model returns an actionable insight.
 */
export function AIInsightBanner({
  moduleKey,
  snapshot,
  fallbackHref,
}: {
  moduleKey: string;
  snapshot: unknown;
  fallbackHref?: string;
}) {
  const aiEnabled = useAiGatewayEnabled();
  const [insight, setInsight] = useState<InsightData | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const payload = useMemo(() => JSON.stringify({ moduleKey, snapshot }), [moduleKey, snapshot]);

  useEffect(() => {
    if (!aiEnabled) {
      setInsight(null);
      return;
    }
    let cancelled = false;
    fetch("/api/ai/insight", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
    })
      .then(async (r) => {
        if (!r.ok) return null;
        const j = (await r.json().catch(() => ({}))) as { data?: InsightData };
        return j.data ?? null;
      })
      .then((data) => {
        if (!cancelled && data?.aiAvailable && data.message) {
          setInsight(data);
        }
      })
      .catch(() => {
        // Non-blocking: ignore transient errors on background insight fetch.
      });
    return () => {
      cancelled = true;
    };
  }, [aiEnabled, payload]);

  if (!aiEnabled || dismissed || !insight?.aiAvailable || !insight.message) {
    return null;
  }

  const href = insight.targetHref || fallbackHref;

  return (
    <div
      role="status"
      className="qk-insight-banner mb-4 rounded-[7px] px-3.5 py-2.5 animate-in fade-in duration-300 space-y-2.5"
    >
      <div className="flex items-center gap-3">
        <div className="qk-spark-box h-[30px] w-[30px] rounded-[7px] grid place-items-center text-white shrink-0">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold text-foreground leading-tight">
            {insight.title || "Workspace insight"}
          </p>
          <p className="text-[11px] text-[#6c6886] dark:text-muted-foreground mt-0.5 truncate">
            {insight.message}
          </p>
        </div>
        {href && (
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#574c9e] dark:text-indigo-300 hover:underline shrink-0"
          >
            {insight.actionLabel || "Review suggestion"}
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss insight"
          className="text-muted-foreground hover:text-foreground p-1 rounded shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {insight.actions && insight.actions.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#dedaf4] dark:border-indigo-500/20">
          {insight.actions.map((act, idx) => (
            <Link
              key={idx}
              href={act.href ?? href ?? "/dashboard"}
              className="rounded-md border border-[#dedaf4] dark:border-indigo-500/25 bg-white/75 dark:bg-card/60 px-2.5 py-1.5 hover:bg-white dark:hover:bg-card transition-colors flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-foreground truncate">{act.label}</p>
                {act.detail && (
                  <p className="text-[10px] text-muted-foreground truncate">{act.detail}</p>
                )}
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-[#574c9e] dark:text-indigo-300 shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
