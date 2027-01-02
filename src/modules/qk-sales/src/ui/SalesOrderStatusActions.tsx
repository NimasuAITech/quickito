"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CtaButton } from "@nimasu/qk-shared/ui-kit";

// Allowed forward transitions per the SO fulfillment pipeline (mirrors module STATUS_FLOW).
const NEXT: Record<string, { value: string; label: string }[]> = {
  draft: [{ value: "confirmed", label: "Confirm" }, { value: "cancelled", label: "Cancel" }],
  confirmed: [{ value: "in_production", label: "Start Production" }, { value: "cancelled", label: "Cancel" }],
  in_production: [{ value: "ready", label: "Mark Ready" }, { value: "cancelled", label: "Cancel" }],
  ready: [{ value: "dispatched", label: "Dispatch" }, { value: "cancelled", label: "Cancel" }],
  dispatched: [{ value: "closed", label: "Close" }],
  closed: [],
  cancelled: [],
};

export function SalesOrderStatusActions({ id, status, canUpdate }: { id: string; status: string; canUpdate: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const transitions = NEXT[status] ?? [];
  if (!canUpdate || transitions.length === 0) return null;

  async function change(next: string) {
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/qk/sales-orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Update failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-2">
        {transitions.map((t) => (
          <CtaButton
            key={t.value}
            variant={t.value === "cancelled" ? "danger" : "secondary"}
            disabled={busy}
            onClick={() => change(t.value)}
            data-track={`sales-order:status-${t.value}`}
          >
            {t.label}
          </CtaButton>
        ))}
      </div>
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
}

