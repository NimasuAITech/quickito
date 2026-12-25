"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@nimasu/ui";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "./page-header";
import { AiImportButton, type ExtractionCandidate } from "./ai-import-button";
import type { DocType } from "../ai/extraction-schemas";

export interface WizardField {
  key: string;
  label: string;
  type?: "text" | "date" | "number" | "textarea";
}

export interface ExtractedLineItem {
  [k: string]: string | number | null | undefined;
}

/**
 * Shared "Import document" wizard. Upload → AI extracts → review scalar fields
 * + extracted line items → either submit to a create route (saveable) or show a
 * review-only "export JSON" action (no save target yet). Name→id resolution for
 * party/supplier is left to the backend route or handled by the caller via
 * buildBody; this component keeps the reviewed values editable first.
 */
export function ImportWizard({
  docType,
  eyebrow,
  title,
  subtitle,
  backHref,
  fields,
  saveable,
  submitUrl,
  buildBody,
  redirectTo,
}: {
  docType: DocType;
  eyebrow: string;
  title: string;
  subtitle: string;
  backHref: string;
  fields: WizardField[];
  saveable: boolean;
  submitUrl?: string;
  buildBody?: (values: Record<string, string>, items: ExtractedLineItem[]) => unknown;
  redirectTo?: (createdId: string | null) => string;
}) {
  const router = useRouter();
  const [extracted, setExtracted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [items, setItems] = useState<ExtractedLineItem[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  function applyCandidate(c: ExtractionCandidate) {
    const next: Record<string, string> = {};
    for (const f of fields) {
      const v = c.fields[f.key];
      if (v != null) next[f.key] = String(v);
    }
    setValues(next);
    setItems(Array.isArray(c.fields.items) ? (c.fields.items as ExtractedLineItem[]) : []);
    setWarnings(c.warnings ?? []);
    setExtracted(true);
  }

  async function submit() {
    if (!saveable || !submitUrl || !buildBody) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(submitUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildBody(values, items)),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Create failed");
      const json = await res.json().catch(() => ({}));
      const id = json.data?.id ?? null;
      router.push(redirectTo ? redirectTo(id) : backHref);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify({ fields: values, items }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${docType}-extract.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const inputClass =
    "w-full border border-border bg-card text-foreground rounded-lg px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary";

  return (
    <div className="max-w-3xl">
      <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </Link>
      <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />

      {error && <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}

      <div className="rounded-xl border border-border bg-card p-5 mb-4">
        <AiImportButton docType={docType} onCandidate={applyCandidate} label="Upload document (PDF, Excel, DOCX)" />
      </div>

      {extracted && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <p className="text-sm font-semibold text-foreground">Review extracted details</p>
          {!saveable && (
            <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-500/15 rounded-lg px-3 py-2">
              This document type has no create flow yet — review the fields and export them to continue manually.
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {fields.map((f) =>
              f.type === "textarea" ? (
                <div key={f.key} className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-foreground mb-1.5">{f.label}</label>
                  <textarea
                    value={values[f.key] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    rows={3}
                    className="w-full border border-border bg-card rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary"
                  />
                </div>
              ) : (
                <div key={f.key}>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">{f.label}</label>
                  <input
                    type={f.type === "date" ? "date" : f.type === "number" ? "number" : "text"}
                    value={values[f.key] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    className={inputClass}
                  />
                </div>
              )
            )}
          </div>

          {items.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Extracted items ({items.length})</label>
              <div className="rounded-lg border border-border divide-y divide-border text-sm max-h-60 overflow-y-auto">
                {items.map((it, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-2 gap-3">
                    <span className="truncate">{String(it.description ?? it.name ?? "—")}</span>
                    <span className="text-muted-foreground shrink-0">
                      {it.qty != null ? `${it.qty} ` : ""}{it.uom != null ? String(it.uom) : ""}
                      {it.rate != null ? ` · ₹${it.rate}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {warnings.length > 0 && (
            <ul className="text-xs text-muted-foreground list-disc pl-5 space-y-0.5">
              {warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Link href={backHref}><Button variant="ghost">Cancel</Button></Link>
            <Button variant="outline" onClick={exportJson}>Export JSON</Button>
            {saveable && <Button onClick={submit} disabled={busy}>{busy ? "Creating…" : "Create record"}</Button>}
          </div>
        </div>
      )}
    </div>
  );
}

