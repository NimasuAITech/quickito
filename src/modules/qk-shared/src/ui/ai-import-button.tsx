"use client";

import { useRef, useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { toast } from "@nimasu/ui";
import type { DocType } from "../ai/extraction-schemas";
import { useAiGatewayEnabled } from "./ai-gateway-context";

export interface ExtractionCandidate {
  fields: Record<string, unknown>;
  confidence: number;
  warnings: string[];
  aiAvailable: boolean;
}

/**
 * "AI Import" affordance: upload a document, POST it to /api/ai/extract for the
 * given docType, and hand the extracted candidate fields to the parent to map
 * onto the form (for user review). Never saves. Degrades with a toast when AI
 * is unavailable.
 */
export function AiImportButton({
  docType,
  onCandidate,
  label = "Import from document",
  variant = "dashed",
}: {
  docType: DocType;
  onCandidate: (candidate: ExtractionCandidate) => void;
  label?: string;
  variant?: "dashed" | "ghost";
}) {
  const aiEnabled = useAiGatewayEnabled();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  if (!aiEnabled) return null;

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;

    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("docType", docType);
      const res = await fetch("/api/ai/extract", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Extraction failed");

      const data = json.data as ExtractionCandidate;
      onCandidate(data);

      for (const w of data.warnings ?? []) toast.warning(w);
      if (!data.aiAvailable) {
        // warnings already surfaced the reason
      } else if (Object.keys(data.fields ?? {}).length > 0) {
        toast.success("Fields pre-filled from your document — please review.");
      } else if ((data.warnings ?? []).length === 0) {
        toast.message("No fields could be extracted.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Extraction failed");
    } finally {
      setBusy(false);
    }
  }

  const base =
    variant === "dashed"
      ? "w-full h-[52px] border border-dashed border-primary/40 bg-primary/5 rounded-lg text-primary flex items-center justify-center gap-2 text-sm font-semibold hover:bg-primary/10 transition-colors"
      : "inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm font-medium text-primary hover:bg-primary/10 transition-colors";

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.xlsx,.xls,.csv,.docx,.txt,application/pdf"
        className="hidden"
        onChange={handleFile}
      />
      <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className={base} data-track="ai:import-document">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        {busy ? "Reading document…" : label}
      </button>
    </>
  );
}

