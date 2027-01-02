"use client";

import { INQUIRY_FIELDS } from "./inquiry-fields";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SectionCard, Button } from "@nimasu/ui";
import { AIContextPanel, CtaButton, CtaLink, type ContextSignal } from "@nimasu/qk-shared/ui-kit";
import { ArrowLeft, ClipboardList, Clock, CheckCircle2, FileText } from "lucide-react";

const STATUS_STYLES: Record<string, string> = {
  new: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  in_progress: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  quoted: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400",
  won: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  lost: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
};

// Allowed forward transitions from each status.
const NEXT_STATUS: Record<string, { value: string; label: string }[]> = {
  new: [{ value: "in_progress", label: "Start" }, { value: "lost", label: "Mark Lost" }],
  in_progress: [{ value: "quoted", label: "Mark Quoted" }, { value: "won", label: "Mark Won" }, { value: "lost", label: "Mark Lost" }],
  quoted: [{ value: "won", label: "Mark Won" }, { value: "lost", label: "Mark Lost" }],
  won: [],
  lost: [{ value: "in_progress", label: "Reopen" }],
};

export interface EnquiryDetail {
  id: string;
  enquiryNo: string;
  subject: string;
  details: string | null;
  meta?: Record<string, string> | null;
  status: string;
  contactName: string | null;
  expectedValue: string | null;
  nextFollowUpAt: Date | string | null;
  partyId: string | null;
}

export interface EnquiryItemRow {
  id: string;
  description: string;
  qty: string;
  uom: string | null;
}

export interface FollowupRow {
  id: string;
  note: string;
  dueAt: Date | string | null;
  doneAt: Date | string | null;
  createdAt: Date | string;
}

function fmtDate(d: Date | string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function EnquiryDetailView({
  editor,
  enquiry,
  items,
  followups,
  partyName,
  canManageFollowups,
  canUpdate,
  canConvert,
}: {
  editor?: React.ReactNode;
  enquiry: EnquiryDetail;
  items: EnquiryItemRow[];
  followups: FollowupRow[];
  partyName: string | null;
  canManageFollowups: boolean;
  canUpdate: boolean;
  canConvert: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function changeStatus(status: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/qk/enquiries/${enquiry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Update failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function addFollowup(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/qk/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enquiryId: enquiry.id, note, dueAt: dueAt || null }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed to add follow-up");
      setNote("");
      setDueAt("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add follow-up");
    } finally {
      setBusy(false);
    }
  }

  async function completeFollowup(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/qk/followups/${id}/complete`, { method: "POST" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const transitions = NEXT_STATUS[enquiry.status] ?? [];

  // Rule-based "connected signals" computed from the record — always render,
  // independent of whether an AI model is configured.
  const openFollowups = followups.filter((f) => !f.doneAt).length;
  const overdue = followups.some(
    (f) => !f.doneAt && f.dueAt && new Date(f.dueAt).getTime() < Date.now()
  );
  const signals: ContextSignal[] = [
    {
      label: "Pipeline stage",
      detail: enquiry.status.replace("_", " "),
      icon: "activity",
      tone: enquiry.status === "won" ? "success" : enquiry.status === "lost" ? "danger" : "neutral",
    },
    {
      label: "Expected value",
      detail: enquiry.expectedValue ? `₹${Number(enquiry.expectedValue).toLocaleString("en-IN")}` : "Not set",
      icon: "rupee",
      tone: "neutral",
    },
    {
      label: "Follow-ups",
      detail: openFollowups === 0 ? "None open" : `${openFollowups} open${overdue ? " · overdue" : ""}`,
      icon: "calendar",
      tone: overdue ? "warning" : "neutral",
    },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_20rem] gap-6 items-start">
      <div className="min-w-0 max-w-4xl">
      <div className="mb-6">
        <Link href="/dashboard/enquiries" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to enquiries
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-foreground">{enquiry.subject}</h1>
              <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[enquiry.status] ?? ""}`}>
                {enquiry.status.replace("_", " ")}
              </span>
            </div>
            <p className="text-muted-foreground mt-1 font-mono text-xs">{enquiry.enquiryNo}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {partyName ?? "—"}{enquiry.contactName ? ` · ${enquiry.contactName}` : ""}
              {enquiry.expectedValue ? ` · ₹${Number(enquiry.expectedValue).toLocaleString("en-IN")}` : ""}
            </p>
          </div>
          {canConvert && enquiry.status !== "won" && enquiry.status !== "lost" && (
            <CtaLink href={`/dashboard/quotations/new?enquiryId=${enquiry.id}`} variant="primary">
              <FileText className="h-3.5 w-3.5" /> Create Quotation
            </CtaLink>
          )}
        </div>
      </div>

      {error && <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}

      {canUpdate && transitions.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {transitions.map((t) => (
            <CtaButton
              key={t.value}
              variant={t.value === "lost" ? "danger" : "secondary"}
              disabled={busy}
              onClick={() => changeStatus(t.value)}
              data-track={`enquiry:status-${t.value}`}
            >
              {t.label}
            </CtaButton>
          ))}
        </div>
      )}

      {enquiry.meta && (
        <dl className="mb-4 grid gap-2 rounded-lg border border-border p-4 text-sm sm:grid-cols-2">
          {INQUIRY_FIELDS.filter(([, k]) => enquiry.meta?.[k]).map(([, k, label]) => (<div key={k}><dt className="text-muted-foreground">{label}</dt><dd>{enquiry.meta?.[k]}</dd></div>))}
        </dl>
      )}
      {enquiry.details && (
        <SectionCard title="Details" icon={ClipboardList} className="mb-4">
          <p className="text-sm text-foreground whitespace-pre-wrap">{enquiry.details}</p>
        </SectionCard>
      )}

      <SectionCard title="Items" icon={ClipboardList} className="mb-4">
        {editor ?? (<>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No items.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-4">Description</th>
                <th className="py-2 pr-4 text-right">Qty</th>
                <th className="py-2 pr-4">UoM</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className="border-b border-border/30">
                  <td className="py-2 pr-4">{it.description}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{Number(it.qty)}</td>
                  <td className="py-2 pr-4">{it.uom ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>)}
      </SectionCard>

      <SectionCard title="Follow-ups" icon={Clock}>
        {canManageFollowups && (
          <form onSubmit={addFollowup} className="mb-4 flex flex-col sm:flex-row gap-2">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a follow-up note…"
              className="flex-1 border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <input
              type="date"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button type="submit" disabled={busy || !note.trim()}>Add</Button>
          </form>
        )}
        {followups.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No follow-ups yet.</p>
        ) : (
          <ul className="space-y-2">
            {followups.map((f) => (
              <li key={f.id} className="flex items-start justify-between gap-3 border-b border-border/30 pb-2">
                <div>
                  <p className={`text-sm ${f.doneAt ? "line-through text-muted-foreground" : "text-foreground"}`}>{f.note}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {f.dueAt ? `Due ${fmtDate(f.dueAt)}` : `Logged ${fmtDate(f.createdAt)}`}
                    {f.doneAt ? ` · Done ${fmtDate(f.doneAt)}` : ""}
                  </p>
                </div>
                {canManageFollowups && !f.doneAt && (
                  <button
                    onClick={() => completeFollowup(f.id)}
                    disabled={busy}
                    className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Done
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      </div>

      {/* AI context panel — inline column on xl, stacks below on smaller screens */}
      <aside className="xl:sticky xl:top-2">
        <AIContextPanel
          recordType="sales_inquiry"
          recordLabel={enquiry.enquiryNo}
          record={{
            id: enquiry.id,
            enquiryNo: enquiry.enquiryNo,
            subject: enquiry.subject,
            status: enquiry.status,
            customer: partyName,
            contact: enquiry.contactName,
            expectedValue: enquiry.expectedValue,
            nextFollowUpAt: enquiry.nextFollowUpAt,
            itemCount: items.length,
            openFollowups,
          }}
          signals={signals}
        />
      </aside>
    </div>
  );
}

