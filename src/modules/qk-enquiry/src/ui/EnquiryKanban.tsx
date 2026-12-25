"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { EnquiryRow } from "./EnquiriesView";

const COLUMNS: { status: string; label: string; accent: string }[] = [
  { status: "new", label: "New", accent: "border-t-sky-400" },
  { status: "in_progress", label: "In Progress", accent: "border-t-amber-400" },
  { status: "quoted", label: "Quoted", accent: "border-t-indigo-400" },
  { status: "won", label: "Won", accent: "border-t-emerald-400" },
  { status: "lost", label: "Lost", accent: "border-t-rose-400" },
];

export function EnquiryKanban({ enquiries, canUpdate }: { enquiries: EnquiryRow[]; canUpdate: boolean }) {
  const router = useRouter();
  const [dragId, setDragId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Optimistic local status overrides so the card jumps columns immediately.
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  function statusOf(e: EnquiryRow) {
    return overrides[e.id] ?? e.status;
  }

  async function drop(status: string) {
    const id = dragId;
    setDragId(null);
    if (!id || !canUpdate) return;
    const current = enquiries.find((e) => e.id === id);
    if (!current || statusOf(current) === status) return;

    setOverrides((p) => ({ ...p, [id]: status }));
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/qk/enquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Update failed");
      router.refresh();
    } catch (err) {
      setOverrides((p) => { const n = { ...p }; delete n[id]; return n; });
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {error && <div className="mb-3 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {COLUMNS.map((col) => {
          const cards = enquiries.filter((e) => statusOf(e) === col.status);
          return (
            <div
              key={col.status}
              onDragOver={(e) => { if (canUpdate) e.preventDefault(); }}
              onDrop={() => drop(col.status)}
              className={`rounded-lg border border-border border-t-2 ${col.accent} bg-card/50 p-2 min-h-[120px]`}
            >
              <div className="flex items-center justify-between px-1 py-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{col.label}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{cards.length}</span>
              </div>
              <div className="space-y-2">
                {cards.map((e) => (
                  <div
                    key={e.id}
                    draggable={canUpdate && !busy}
                    onDragStart={() => setDragId(e.id)}
                    className={`rounded-md border border-border bg-background p-2.5 shadow-sm ${canUpdate ? "cursor-grab active:cursor-grabbing" : ""}`}
                  >
                    <Link href={`/dashboard/enquiries/${e.id}`} className="block">
                      <p className="text-sm font-medium text-foreground line-clamp-2 hover:underline">{e.subject}</p>
                      <p className="text-xs text-muted-foreground mt-1 font-mono">{e.enquiryNo}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{e.partyName ?? "—"}</p>
                      {e.expectedValue && (
                        <p className="text-xs font-medium text-foreground mt-1 tabular-nums">₹{Number(e.expectedValue).toLocaleString("en-IN")}</p>
                      )}
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

