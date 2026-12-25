"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SectionCard, StatCard, Button } from "@nimasu/ui";
import { PageHeader } from "@nimasu/qk-shared/ui-kit";
import { Clock, AlertTriangle, CalendarClock, CheckCircle2 } from "lucide-react";
import type { FollowupInboxRow } from "../index";

function daysUntil(due: Date | string): number {
  const d = new Date(due).getTime();
  const now = Date.now();
  return Math.floor((d - now) / (1000 * 60 * 60 * 24));
}

type Bucket = "overdue" | "soon" | "week" | "later";

function bucketOf(due: Date | string | null): Bucket {
  if (!due) return "later";
  const days = daysUntil(due);
  if (days < 0) return "overdue";
  if (days < 3) return "soon";
  if (days < 7) return "week";
  return "later";
}

const BUCKET_META: Record<Exclude<Bucket, "later">, { label: string; style: string }> = {
  overdue: { label: "Overdue", style: "text-rose-600" },
  soon: { label: "Due soon (< 3 days)", style: "text-amber-600" },
  week: { label: "This week (3–7 days)", style: "text-sky-600" },
};

export function FollowupInboxView({ followups, canManage }: { followups: FollowupInboxRow[]; canManage: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function complete(id: string) {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/qk/followups/${id}/complete`, { method: "POST" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  const grouped: Record<Exclude<Bucket, "later">, FollowupInboxRow[]> = { overdue: [], soon: [], week: [] };
  for (const f of followups) {
    const b = bucketOf(f.dueAt);
    if (b !== "later") grouped[b].push(f);
  }

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow="Commercial"
        eyebrowIcon={Clock}
        title="Follow-up inbox"
        subtitle="Open follow-ups grouped by due date."
      />

      {error && <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard label="Overdue" value={grouped.overdue.length} icon={AlertTriangle} accent="pink" />
        <StatCard label="Due soon (< 3d)" value={grouped.soon.length} icon={Clock} accent="amber" />
        <StatCard label="This week (3–7d)" value={grouped.week.length} icon={CalendarClock} accent="sky" />
      </div>

      {followups.length === 0 ? (
        <SectionCard title="All caught up" icon={CheckCircle2}>
          <p className="text-sm text-muted-foreground py-6 text-center">No open follow-ups. Nice work!</p>
        </SectionCard>
      ) : (
        (["overdue", "soon", "week"] as const).map((b) =>
          grouped[b].length === 0 ? null : (
            <SectionCard key={b} title={BUCKET_META[b].label} icon={Clock} className="mb-4">
              <ul className="space-y-2">
                {grouped[b].map((f) => (
                  <li key={f.id} className="flex items-start justify-between gap-3 border-b border-border/30 pb-2 last:border-0">
                    <div>
                      <p className="text-sm text-foreground">{f.note}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        <Link href={`/dashboard/enquiries/${f.enquiryId}`} className="font-mono hover:underline">{f.enquiryNo}</Link>
                        {" · "}{f.subject}{f.partyName ? ` · ${f.partyName}` : ""}
                        {f.dueAt ? ` · due ${new Date(f.dueAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
                      </p>
                    </div>
                    {canManage && (
                      <Button variant="outline" size="sm" disabled={busy === f.id} onClick={() => complete(f.id)} data-track="followup:complete">
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Done
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </SectionCard>
          )
        )
      )}
    </div>
  );
}

