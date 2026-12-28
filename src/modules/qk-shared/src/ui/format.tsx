"use client";

import { cn } from "@nimasu/ui";

export type StatusTone = "success" | "info" | "warning" | "danger" | "neutral";

const TONE_CLASS: Record<StatusTone, string> = {
  success: "bg-[#eaf6f0] text-[#21744f] border-[#21744f]/15 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/20",
  info: "bg-[#edf4ff] text-[#2b62ad] border-[#2b62ad]/15 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/20",
  warning: "bg-[#fff4df] text-[#98600f] border-[#98600f]/15 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/20",
  danger: "bg-[#fceeee] text-[#ad4242] border-[#ad4242]/15 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/20",
  neutral: "bg-[#edf0ef] text-[#64706a] border-[#64706a]/15 dark:bg-muted dark:text-muted-foreground dark:border-border",
};

/**
 * Status pill with glowing dot matching the Quickito industrial-futurist design.
 * Pass a tone map (status → tone) once per module. Label defaults to the humanized status.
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
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2 py-[3px] text-[10px] font-semibold capitalize backdrop-blur-[5px]",
        TONE_CLASS[tone]
      )}
    >
      <span className="qk-status-dot h-[5px] w-[5px] rounded-full bg-current shrink-0" />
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

