"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";

// Allowed forward transitions from each quotation status.
const NEXT: Record<string, { value: string; label: string }[]> = {
  draft: [{ value: "sent", label: "Mark Sent" }],
  sent: [{ value: "accepted", label: "Mark Accepted" }, { value: "rejected", label: "Mark Rejected" }, { value: "expired", label: "Mark Expired" }],
  accepted: [],
  rejected: [{ value: "sent", label: "Re-send" }],
  expired: [{ value: "sent", label: "Re-send" }],
};

export function QuotationStatusActions({ id, status, canUpdate }: { id: string; status: string; canUpdate: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const transitions = NEXT[status] ?? [];
  if (!canUpdate || transitions.length === 0) return null;

  async function change(next: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/qk/quotations/${id}`, {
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
      <div className="flex gap-2">
        {transitions.map((t) => (
          <Button key={t.value} variant="default" size="sm" disabled={busy} onClick={() => change(t.value)} data-track={`quotation:status-${t.value}`}>
            {t.label}
          </Button>
        ))}
      </div>
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
}

