"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CtaButton } from "@nimasu/qk-shared/ui-kit";

// Approval + lifecycle actions on a PO detail page. The server enforces the real
// state machine; this only surfaces the actions valid for the current status + role.
export function PurchaseOrderStatusActions({
  id,
  status,
  canApprove,
  canSubmit,
}: {
  id: string;
  status: string;
  canApprove: boolean;
  canSubmit: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post(path: string, body?: unknown) {
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/qk/purchase/orders/${id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Action failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  const canSubmitNow = canSubmit && (status === "draft" || status === "rejected");
  const canDecideNow = canApprove && status === "pending";
  if (!canSubmitNow && !canDecideNow) return null;

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-2">
        {canSubmitNow && (
          <CtaButton variant="primary" disabled={busy} onClick={() => post("submit")} data-track="purchase-order:submit">
            {status === "rejected" ? "Re-submit" : "Submit for approval"}
          </CtaButton>
        )}
        {canDecideNow && (
          <>
            <CtaButton variant="secondary" disabled={busy} onClick={() => post("decision", { decision: "approved" })} data-track="purchase-order:approve">Approve</CtaButton>
            <CtaButton variant="danger" disabled={busy} onClick={() => post("decision", { decision: "rejected" })} data-track="purchase-order:reject">Reject</CtaButton>
          </>
        )}
      </div>
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
}

