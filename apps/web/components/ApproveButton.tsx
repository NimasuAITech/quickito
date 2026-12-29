"use client";
import { approveQuote } from "../lib/line-actions";

export function ApproveButton({ id }: { id: string }) {
  return <button className="mt-4 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground" onClick={() => approveQuote(id)}>Approve quotation</button>;
}
