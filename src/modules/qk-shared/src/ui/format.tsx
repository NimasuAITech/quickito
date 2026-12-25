"use client";

import { cn } from "@nimasu/ui";

export type StatusTone = "success" | "info" | "warning" | "danger" | "neutral";

const TONE_CLASS: Record<StatusTone, string> = {
  success: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  info: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  warning: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  danger: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
  neutral: "bg-muted text-muted-foreground",
};

/**
 * Status pill. Pass a tone map (status → tone) once per module to dedupe the
 * per-module STATUS_STYLES objects. Label defaults to the humanized status.
 */
export function StatusBadge({
  status,
  toneMap,
  label,
}: {
  status: string;
  toneMap?: Record<string, StatusTone>;
  label?: string;
}) {
  const tone = toneMap?.[status] ?? "neutral";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium capitalize",
        TONE_CLASS[tone]
      )}
    >
      {label ?? status.replace(/_/g, " ")}
    </span>
  );
}

export function moneyInr(v: string | number | null | undefined): string {
  if (v == null || v === "") return "—";
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return `₹${n.toLocaleString("en-IN")}`;
}

export function dateShort(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function dateTiny(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

