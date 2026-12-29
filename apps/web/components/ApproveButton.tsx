"use client";
import { approveQuote } from "../lib/line-actions";

export function ApproveButton({ id }: { id: string }) {
  return (
    <button
      className="mt-4 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
      onClick={async () => {
        await approveQuote(id);
        window.dispatchEvent(new Event("qk:notifications-refresh"));
      }}
    >
      Approve quotation
    </button>
  );
}
