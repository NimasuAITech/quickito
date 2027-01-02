"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, SectionCard } from "@nimasu/ui";
import { StatusBadge, dateShort, type StatusTone } from "@nimasu/qk-shared/ui-kit";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import type { SupplierOption } from "../index";

const STATUS_TONE: Record<string, StatusTone> = {
  draft: "neutral",
  submitted: "info",
  ordered: "success",
  cancelled: "danger",
};

interface PrItem {
  id: string;
  description: string;
  qty: string;
  uom: string | null;
}

export function PurchaseRequestDetailView({
  pr,
  items,
  suppliers,
  canCreatePo,
}: {
  pr: {
    id: string;
    prNo: string;
    status: string;
    source: string;
    neededBy: Date | string | null;
    notes: string | null;
    createdAt: Date | string;
  };
  items: PrItem[];
  suppliers: SupplierOption[];
  canCreatePo: boolean;
}) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function convertToPo() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/qk/purchase/requests/${pr.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ supplierId: supplierId || null }),
      });
      const json = (await res.json().catch(() => ({}))) as { data?: { id?: string }; error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to convert PR to PO");
      if (json.data?.id) router.push(`/dashboard/purchase/orders/${json.data.id}`);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to convert PR to PO");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/dashboard/purchase/requests"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to purchase requests
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground font-mono">{pr.prNo}</h1>
            <StatusBadge status={pr.status} toneMap={STATUS_TONE} />
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Source: {pr.source === "auto" ? "Auto reorder" : "Manual"} · Needed by {dateShort(pr.neededBy)} · Created {dateShort(pr.createdAt)}
          </p>
        </div>

        {canCreatePo && pr.status !== "ordered" && pr.status !== "cancelled" && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="h-9 rounded-lg border border-border bg-card px-3 text-xs text-foreground"
            >
              <option value="">— Optional supplier —</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              disabled={busy}
              onClick={convertToPo}
              className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold"
              data-track="purchase-request:convert-to-po"
            >
              <ShoppingBag className="h-3.5 w-3.5 mr-1.5" />
              {busy ? "Converting…" : "Convert to PO"}
            </Button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">
          {error}
        </div>
      )}

      {pr.notes && (
        <SectionCard title="Notes">
          <p className="text-sm text-muted-foreground whitespace-pre-wrap">{pr.notes}</p>
        </SectionCard>
      )}

      <SectionCard title="Requested items">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-4">Item / Description</th>
                <th className="py-2 pr-4 text-right">Qty</th>
                <th className="py-2">Unit</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className="border-b border-border/30 last:border-b-0">
                  <td className="py-2.5 pr-4 font-medium text-foreground">{it.description}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{Number(it.qty)}</td>
                  <td className="py-2.5 text-muted-foreground">{it.uom ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
