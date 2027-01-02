"use client";
import { approveQuote } from "../lib/line-actions";

export function ApproveButton({ id }: { id: string }) {
  return (
    <button
      className="qk-btn-primary mt-4 rounded-lg px-4 h-9 text-xs font-semibold"
      onClick={async () => {
        await approveQuote(id);
        window.dispatchEvent(new Event("qk:notifications-refresh"));
      }}
    >
      Approve quotation
    </button>
  );
}
