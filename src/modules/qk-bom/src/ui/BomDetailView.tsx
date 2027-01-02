"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SectionCard } from "@nimasu/ui";
import { AIContextPanel, CtaButton, type ContextSignal } from "@nimasu/qk-shared/ui-kit";
import { ArrowLeft, CheckCircle2, Workflow } from "lucide-react";
import type { BomDetail } from "../index";

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300",
  published: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  archived: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
};

export function BomDetailView({ bom, canPublish }: { bom: BomDetail; canPublish: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function publish() {
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/qk/bom/${bom.id}/publish`, { method: "POST" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Publish failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_20rem] gap-6 items-start">
      <div className="min-w-0 max-w-5xl">
      <Link href="/dashboard/bom" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to BoMs
      </Link>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground font-mono">{bom.bomNo}<span className="text-muted-foreground text-lg"> v{bom.version}</span></h1>
            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[bom.status] ?? ""}`}>{bom.status}</span>
          </div>
          <p className="text-muted-foreground mt-1">
            <span className="font-mono text-xs">{bom.itemCode}</span> {bom.itemName}
            {bom.processName && <span className="ml-2 inline-flex items-center gap-1"><Workflow className="h-3.5 w-3.5" /> {bom.processName}</span>}
          </p>
        </div>
        {canPublish && bom.status === "draft" && (
          <CtaButton variant="primary" onClick={publish} disabled={busy} data-track="bom:publish">
            <CheckCircle2 className="h-3.5 w-3.5" /> {busy ? "Publishing…" : "Publish"}
          </CtaButton>
        )}
      </div>

      {error && <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="rounded-xl border border-border p-4">
          <div className="text-xs text-muted-foreground">Output</div>
          <div className="text-xl font-semibold tabular-nums">{Number(bom.outputQty)} {bom.uom ?? ""}</div>
        </div>
        <div className="rounded-xl border border-border p-4">
          <div className="text-xs text-muted-foreground">Total material cost</div>
          <div className="text-xl font-semibold tabular-nums">₹{bom.totalCost.toLocaleString("en-IN")}</div>
        </div>
        <div className="rounded-xl border border-border p-4">
          <div className="text-xs text-muted-foreground">Cost per unit</div>
          <div className="text-xl font-semibold tabular-nums">₹{bom.unitCost.toLocaleString("en-IN")}</div>
        </div>
      </div>

      <SectionCard title="Components" icon={Workflow}>
        {bom.components.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">No components.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-4">Component</th>
                  <th className="py-2 pr-4 text-right">Qty</th>
                  <th className="py-2 pr-4 text-right">Scrap %</th>
                  <th className="py-2 pr-4 text-right">Std Cost</th>
                  <th className="py-2 pr-4 text-right">Line Cost</th>
                </tr>
              </thead>
              <tbody>
                {bom.components.map((c, i) => (
                  <tr key={`${c.itemId}-${i}`} className="border-b border-border/30">
                    <td className="py-2.5 pr-4"><span className="font-mono text-xs text-muted-foreground">{c.itemCode}</span> {c.itemName}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{Number(c.qty)} {c.uom ?? ""}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-muted-foreground">{Number(c.scrapPct)}%</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-muted-foreground">{c.standardCost != null ? `₹${Number(c.standardCost).toLocaleString("en-IN")}` : "—"}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums font-medium">₹{c.lineCost.toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold">
                  <td className="py-2.5 pr-4" colSpan={4}>Total</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">₹{bom.totalCost.toLocaleString("en-IN")}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </SectionCard>

      {bom.notes && <p className="mt-4 text-sm text-muted-foreground whitespace-pre-wrap">{bom.notes}</p>}
      </div>

      <aside className="xl:sticky xl:top-2">
        <AIContextPanel
          recordType="bom"
          recordLabel={`${bom.bomNo} v${bom.version}`}
          record={{
            id: bom.id,
            bomNo: bom.bomNo,
            status: bom.status,
            finishedGood: bom.itemName,
            components: bom.components.length,
            totalCost: bom.totalCost,
            unitCost: bom.unitCost,
          }}
          signals={[
            { label: "Status", detail: bom.status, icon: "check", tone: bom.status === "published" ? "success" : "neutral" },
            { label: "Rolled cost", detail: `₹${Number(bom.totalCost).toLocaleString("en-IN")}`, icon: "rupee" },
            { label: "Components", detail: `${bom.components.length} · unit ₹${Number(bom.unitCost).toLocaleString("en-IN")}`, icon: "layers" },
          ] satisfies ContextSignal[]}
        />
      </aside>
    </div>
  );
}

