"use client";
import Link from "next/link";
import { useState } from "react";
import type { TimelineRow } from "../lib/timeline";

const DAY = 86_400_000;
const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);

export function TimelineSwitch({ rows, children }: { rows: TimelineRow[] | null; children: React.ReactNode }) {
  const [view, setView] = useState<"table" | "timeline">("table");
  const [week, setWeek] = useState(0);
  if (!rows) return <>{children}</>;
  const today = new Date();
  const from = midnight(+today) - ((today.getDay() + 6) % 7) * DAY + week * 7 * DAY;
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => from + d * DAY);
  const shown = rows.filter((r) => midnight(r.start) < from + 7 * DAY && Math.max(r.end, r.start) >= from);
  const btn = "rounded-md border border-border px-3 py-1 text-sm";

  return (
    <>
      <div className="mb-3 flex gap-2">
        {(["table", "timeline"] as const).map((v) => (
          <button key={v} className={btn + " capitalize " + (view === v ? "bg-primary text-primary-foreground" : "")} onClick={() => setView(v)}>{v}</button>
        ))}
        {view === "timeline" && (
          <span className="ml-auto flex gap-2">
            <button className={btn} onClick={() => setWeek(week - 1)}>Previous</button>
            <button className={btn} onClick={() => setWeek(0)}>This week</button>
            <button className={btn} onClick={() => setWeek(week + 1)}>Next</button>
          </span>
        )}
      </div>
      {view === "table" ? children : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <div className="min-w-[48rem] text-sm">
            <div className="grid grid-cols-[12rem_repeat(7,1fr)] border-b border-border text-muted-foreground">
              <span className="p-3">Record</span>
              {days.map((d) => <span key={d} className="border-l border-border p-3 text-center">{new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span>)}
            </div>
            {shown.map((r) => {
              const a = Math.max(0, Math.round((midnight(r.start) - from) / DAY));
              const b = Math.min(6, Math.max(a, Math.round((midnight(r.end) - from) / DAY)));
              return (
                <div key={r.id} className="grid grid-cols-[12rem_repeat(7,1fr)] items-center border-b border-border py-2">
                  <span className="px-3" style={{ gridRow: 1, gridColumn: 1 }}>
                    {r.href ? <Link href={r.href} className="font-medium">{r.label}</Link> : <b>{r.label}</b>}
                    <span className="block text-xs text-muted-foreground">{r.sub}</span>
                  </span>
                  <span className="truncate rounded border-l-4 border-primary bg-primary/15 px-2 py-1 capitalize" style={{ gridRow: 1, gridColumn: `${a + 2} / ${b + 3}` }}>{r.status}</span>
                </div>
              );
            })}
            {!shown.length && <p className="p-6 text-center text-muted-foreground">No records this week.</p>}
          </div>
        </div>
      )}
    </>
  );
}
