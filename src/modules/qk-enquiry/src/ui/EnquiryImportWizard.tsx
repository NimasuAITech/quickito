"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import { PageHeader, AiImportButton, type ExtractionCandidate } from "@nimasu/qk-shared/ui-kit";
import { FileText, ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { PartyOption } from "./EnquiryForm";

const inputClass =
  "w-full border border-border bg-card text-foreground rounded-lg px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary";

interface ReviewItem { description: string; qty: string; uom: string }

/**
 * Dedicated "Import document" wizard: drop a customer RFQ/PO → AI extracts →
 * review the mapped fields → create the inquiry. Shares the extraction engine
 * with the in-form AI Import affordance.
 */
export function EnquiryImportWizard({ parties }: { parties: PartyOption[] }) {
  const router = useRouter();
  const [extracted, setExtracted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [subject, setSubject] = useState("");
  const [partyId, setPartyId] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [contactName, setContactName] = useState("");
  const [customerOwner, setCustomerOwner] = useState("");
  const [details, setDetails] = useState("");
  const [nextFollowUpAt, setNextFollowUpAt] = useState("");
  const [items, setItems] = useState<ReviewItem[]>([]);

  function applyCandidate(c: ExtractionCandidate) {
    const f = c.fields;
    if (typeof f.subject === "string") setSubject(f.subject);
    if (typeof f.contactName === "string") setContactName(f.contactName);
    if (typeof f.details === "string") setDetails(f.details);
    if (typeof f.expectedDate === "string") setNextFollowUpAt(f.expectedDate);
    if (typeof f.partyName === "string") {
      const match = parties.find((p) => p.name.toLowerCase() === (f.partyName as string).toLowerCase());
      if (match) setPartyId(match.id);
    }
    if (Array.isArray(f.items)) {
      setItems(
        (f.items as Record<string, unknown>[]).map((it) => ({
          description: String(it.description ?? ""),
          qty: it.qty != null ? String(it.qty) : "1",
          uom: it.uom != null ? String(it.uom) : "",
        }))
      );
    }
    setExtracted(true);
  }

  async function create() {
    if (!subject.trim()) {
      setError("Subject is required");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/qk/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          partyId: partyId || null,
          contactName: contactName ? `${countryCode} ${contactName}` : null,
          meta: customerOwner.trim() ? { owner: customerOwner.trim() } : undefined,
          details: details || null,
          nextFollowUpAt: nextFollowUpAt || null,
          items: items.filter((i) => i.description.trim()).map((i) => ({ description: i.description, qty: i.qty || "1", uom: i.uom || null })),
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed to create inquiry");
      const json = await res.json().catch(() => ({}));
      if (json.data?.id) router.push(`/dashboard/enquiries/${json.data.id}`);
      else router.push("/dashboard/enquiries");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create inquiry");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <Link href="/dashboard/enquiries" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to inquiries
      </Link>
      <PageHeader
        eyebrow="Commercial"
        eyebrowIcon={FileText}
        title="Import inquiry from document"
        subtitle="Upload a customer RFQ, email, or spec. AI extracts the details for your review before creating the inquiry."
      />

      {error && (
        <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>
      )}

      <div className="rounded-xl border border-border bg-card p-5 mb-4">
        <AiImportButton docType="sales_inquiry" onCandidate={applyCandidate} label="Upload document (PDF, Excel, DOCX)" />
      </div>

      {extracted && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <p className="text-sm font-semibold text-foreground">Review extracted details</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Subject *</label>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Customer</label>
              <select value={partyId} onChange={(e) => setPartyId(e.target.value)} className={inputClass}>
                <option value="">— Select —</option>
                {Array.from(new Map(parties.map((p) => [p.name.trim().toLowerCase(), p])).values()).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Phone number</label>
              <div className="flex gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-24 shrink-0 border border-border bg-card text-foreground rounded-lg px-2 h-10 text-sm"
                >
                  <option value="+91">+91 (IN)</option>
                  <option value="+1">+1 (US)</option>
                  <option value="+44">+44 (UK)</option>
                  <option value="+971">+971 (AE)</option>
                  <option value="+65">+65 (SG)</option>
                </select>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={15}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value.replace(/\D/g, ""))}
                  placeholder="Digits only"
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Customer Owner</label>
              <input
                value={customerOwner}
                onChange={(e) => setCustomerOwner(e.target.value.replace(/[^A-Za-z\s]/g, ""))}
                placeholder="Alphabets only"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Response due</label>
              <input type="date" value={nextFollowUpAt} onChange={(e) => setNextFollowUpAt(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5">Requirement</label>
            <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} className="w-full border border-border bg-card rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary" />
          </div>
          {items.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Extracted items ({items.length})</label>
              <div className="rounded-lg border border-border divide-y divide-border text-sm">
                {items.map((it, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-2">
                    <span className="truncate">{it.description || "—"}</span>
                    <span className="text-muted-foreground shrink-0">{it.qty} {it.uom}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Link href="/dashboard/enquiries"><Button variant="ghost">Cancel</Button></Link>
            <Button onClick={create} disabled={busy || !subject.trim()}>{busy ? "Creating…" : "Create inquiry"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

