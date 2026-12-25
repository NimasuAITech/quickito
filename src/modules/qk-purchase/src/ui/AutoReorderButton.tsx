"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import { Wand2 } from "lucide-react";

// Triggers the reorder-scan rule which drafts a PR for every below-reorder item.
export function AutoReorderButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/qk/purchase/requests/auto-reorder", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed");
      if (json.data?.prNo) {
        setMsg(`Drafted ${json.data.prNo}`);
        router.refresh();
      } else {
        setMsg("Nothing below reorder level");
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
      <Button variant="outline" disabled={busy} onClick={run} data-track="purchase-request:auto-reorder">
        <Wand2 className="h-4 w-4 mr-1.5" /> {busy ? "Scanning…" : "Auto-draft reorder"}
      </Button>
    </div>
  );
}

