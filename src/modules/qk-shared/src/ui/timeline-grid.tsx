"use client";

import Link from "next/link";
import { createContext, useContext, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface TimelineItem {
  id: string;
  label: string;
  sub: string;
  status: string;
  start: number;
  end: number;
  href: string | null;
}

const TimelineEnabledContext = createContext<boolean>(false);

export function TimelineProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <TimelineEnabledContext.Provider value={enabled}>
      {children}
    </TimelineEnabledContext.Provider>
  );
}

export function useTimelineEnabled(): boolean {
  return useContext(TimelineEnabledContext);
}

const DAY = 86_400_000;
const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);

export function toTimelineItems(rows: unknown[], base: string | null): TimelineItem[] {
  return (rows as Record<string, unknown>[]).flatMap((r) => {
    const start =
      r.createdAt ??
      r.orderDate ??
      r.invoiceDate ??
      r.quoteDate ??
      r.deliveryDate ??
      r.dispatchedAt;
    if (!start) return [];
    const end =
      r.nextFollowUpAt ??
      r.validTill ??
      r.expectedDispatchAt ??
      r.dueDate ??
      r.actualArrivalAt ??
      r.estimatedArrivalAt ??
      start;
    const label = String(
      r.enquiryNo ??
        r.quotationNo ??
        r.quoteNo ??
        r.soNo ??
        r.invoiceNo ??
        r.deliveryNo ??
        r.dispatchNo ??
        r.itemName ??
        r.id ??
        ""
    );
    const sub = String(r.partyName ?? r.warehouseName ?? r.subject ?? "");
    const status = String(r.status ?? r.movementType ?? "active").replace(/_/g, " ");
    const id = String(r.id ?? label);
    return [
      {
        id,
        label,
        sub,
        status,
        start: +new Date(start as string | number | Date),
        end: +new Date(end as string | number | Date),
        href: base ? `${base}/${id}` : null,
      },
    ];
  });
}

export function TimelineGrid({
  rows,
  emptyText = "No records scheduled in this week.",
}: {
  rows: TimelineItem[];
  emptyText?: string;
}) {
  const [week, setWeek] = useState(0);
  const today = new Date();
  const from = midnight(+today) - ((today.getDay() + 6) % 7) * DAY + week * 7 * DAY;
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => from + d * DAY);
  const shown = rows.filter(
    (r) => midnight(r.start) < from + 7 * DAY && Math.max(r.end, r.start) >= from
  );

  return (
    <div className="p-3 sm:p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {new Date(days[0]!).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} –{" "}
          {new Date(days[6]!).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWeek((w) => w - 1)}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <button
            type="button"
            onClick={() => setWeek(0)}
            className="rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent"
          >
            This week
          </button>
          <button
            type="button"
            onClick={() => setWeek((w) => w + 1)}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <div className="min-w-[48rem] text-sm">
          <div className="grid grid-cols-[12rem_repeat(7,1fr)] border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground">
            <span className="p-3">Record</span>
            {days.map((d) => (
              <span key={d} className="border-l border-border p-3 text-center">
                {new Date(d).toLocaleDateString("en-IN", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </span>
            ))}
          </div>
          {shown.map((r) => {
            const a = Math.max(0, Math.round((midnight(r.start) - from) / DAY));
            const b = Math.min(6, Math.max(a, Math.round((midnight(r.end) - from) / DAY)));
            return (
              <div
                key={r.id}
                className="grid grid-cols-[12rem_repeat(7,1fr)] items-center border-b border-border/60 py-2.5 last:border-b-0"
              >
                <span className="px-3 min-w-0" style={{ gridRow: 1, gridColumn: 1 }}>
                  {r.href ? (
                    <Link href={r.href} className="font-mono text-xs font-semibold text-primary hover:underline truncate block">
                      {r.label}
                    </Link>
                  ) : (
                    <b className="font-mono text-xs font-semibold truncate block">{r.label}</b>
                  )}
                  <span className="block text-[11px] text-muted-foreground truncate">{r.sub}</span>
                </span>
                <span
                  className="mx-1 truncate rounded border-l-4 border-primary bg-primary/15 px-2 py-1 text-xs font-medium text-primary capitalize"
                  style={{ gridRow: 1, gridColumn: `${a + 2} / ${b + 3}` }}
                >
                  {r.status}
                </span>
              </div>
            );
          })}
          {!shown.length && (
            <p className="p-8 text-center text-xs text-muted-foreground">{emptyText}</p>
          )}
        </div>
      </div>
    </div>
  );
}
