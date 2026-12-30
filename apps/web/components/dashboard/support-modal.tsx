"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { X, LifeBuoy, Loader2, CheckCircle2, ImagePlus, Send } from "lucide-react";

interface Ticket {
  id: string;
  ticketNo: string;
  screen: string;
  subject: string;
  details: string;
  status: string;
  adminResponse: string | null;
  respondedAt: string | null;
  createdAt: string;
}

const STATUS_CLASS: Record<string, string> = {
  open: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  in_progress: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300",
  resolved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300",
  closed: "bg-muted text-muted-foreground",
};

export function SupportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const [tab, setTab] = useState<"new" | "list">("new");
  const [screen, setScreen] = useState(pathname || "/dashboard");
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [screenshotData, setScreenshotData] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedNo, setSubmittedNo] = useState<string | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      setScreen(pathname || "/dashboard");
      setSubmittedNo(null);
      setError(null);
    }
  }, [open, pathname]);

  const loadTickets = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch("/api/qk/support");
      if (res.ok) {
        const json = await res.json();
        setTickets(json.data ?? []);
      }
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (open && tab === "list") {
      void loadTickets();
    }
  }, [open, tab, loadTickets]);

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please attach an image file (PNG, JPG, WEBP)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setScreenshotData(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!subject.trim() || !details.trim()) {
      setError("Please enter a subject and incident details");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/qk/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          screen: screen.trim() || pathname,
          subject: subject.trim(),
          details: details.trim(),
          screenshotData,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to submit ticket");
        return;
      }
      setSubmittedNo(json.data?.ticketNo ?? "Submitted");
      setSubject("");
      setDetails("");
      setScreenshotData(null);
    } catch {
      setError("Failed to submit ticket");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" onMouseDown={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-brand-gradient grid place-items-center text-white">
              <LifeBuoy className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Support &amp; Incident Desk</h2>
              <p className="text-[11px] text-muted-foreground">Report an issue or view responses from Platform Support</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-muted-foreground hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex border-b border-border px-5 gap-6 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab("new")}
            className={`py-2.5 border-b-2 transition-colors ${
              tab === "new" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Report Incident
          </button>
          <button
            type="button"
            onClick={() => setTab("list")}
            className={`py-2.5 border-b-2 transition-colors ${
              tab === "list" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            My Tickets
          </button>
        </div>

        <div className="p-5 max-h-[70vh] overflow-y-auto">
          {tab === "new" ? (
            submittedNo ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                <p className="text-sm font-bold text-foreground">Ticket {submittedNo} submitted</p>
                <p className="text-xs text-muted-foreground">
                  Our platform support team has received your incident and screen details.
                </p>
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSubmittedNo(null)}
                    className="px-3.5 py-1.5 rounded-lg border border-border text-xs font-semibold hover:bg-accent"
                  >
                    Submit another
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedNo(null);
                      setTab("list");
                    }}
                    className="qk-btn-primary px-3.5 py-1.5 rounded-lg text-xs font-semibold"
                  >
                    View my tickets
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <label className="block">
                  <span className="block text-xs font-semibold text-foreground mb-1">Screen / Page</span>
                  <input
                    type="text"
                    value={screen}
                    onChange={(e) => setScreen(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-xs font-mono"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-foreground mb-1">Subject *</span>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Short summary of the issue"
                    className="w-full h-9 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-foreground mb-1">Incident Details *</span>
                  <textarea
                    required
                    rows={4}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Describe what happened, steps to reproduce, or error message..."
                    className="w-full rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-background px-3 py-2 text-sm"
                  />
                </label>
                <div>
                  <span className="block text-xs font-semibold text-foreground mb-1">Screen Screenshot (optional)</span>
                  <label className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[#b8cac2] dark:border-border px-3 py-2.5 text-xs text-muted-foreground cursor-pointer hover:bg-accent/40">
                    <span className="flex items-center gap-2">
                      <ImagePlus className="h-4 w-4 text-primary" />
                      {screenshotData ? "Screenshot attached (click to replace)" : "Attach a screenshot image"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFile(e.target.files?.[0])}
                    />
                  </label>
                  {screenshotData && (
                    <div className="mt-2 relative inline-block">
                      <img src={screenshotData} alt="Screen attachment" className="max-h-28 rounded-lg border border-border" />
                      <button
                        type="button"
                        onClick={() => setScreenshotData(null)}
                        className="absolute -top-2 -right-2 h-5 w-5 rounded-full bg-rose-600 text-white grid place-items-center text-[10px]"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
                {error && <p className="text-xs text-rose-600">{error}</p>}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-lg border border-border text-xs font-semibold hover:bg-accent"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="qk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    Submit ticket
                  </button>
                </div>
              </form>
            )
          ) : loadingList ? (
            <div className="py-10 text-center text-xs text-muted-foreground">Loading tickets…</div>
          ) : tickets.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">No support tickets submitted yet.</div>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div key={t.id} className="rounded-xl border border-border p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-foreground">{t.ticketNo}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${STATUS_CLASS[t.status] ?? STATUS_CLASS.open}`}>
                      {t.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-foreground">{t.subject}</p>
                  <p className="text-[11px] font-mono text-muted-foreground">Screen: {t.screen}</p>
                  <p className="text-xs text-muted-foreground whitespace-pre-wrap">{t.details}</p>
                  {t.adminResponse && (
                    <div className="mt-2 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-2.5 text-xs">
                      <p className="font-bold text-emerald-800 dark:text-emerald-300 text-[11px] mb-0.5">
                        Platform Support Response
                      </p>
                      <p className="text-emerald-900 dark:text-emerald-100 whitespace-pre-wrap">{t.adminResponse}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
