"use client";

import Link from "next/link";
import { SectionCard } from "@nimasu/ui";
import { ShieldCheck } from "lucide-react";
import type { PurchaseOrderRow } from "../index";

function fmtDate(d: Date | string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// Pending-approval queue. Decisions are made on the PO detail page (role-gated there).
export function ApprovalInboxView({ orders }: { orders: PurchaseOrderRow[] }) {
  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary mb-1"><ShieldCheck className="h-3.5 w-3.5" /> Engineering & Supply</div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">PO approvals</h1>
        <p className="text-muted-foreground mt-1 text-sm">Purchase orders awaiting your decision.</p>
      </div>

      <SectionCard title={`Pending approval (${orders.length})`}>
        {orders.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">Nothing awaiting approval. You're all caught up.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground border-b border-border">
                  <th className="py-2 pr-4 font-medium">PO No.</th>
                  <th className="py-2 pr-4 font-medium">Supplier</th>
                  <th className="py-2 pr-4 font-medium text-right">Value</th>
                  <th className="py-2 pr-4 font-medium">Expected</th>
                  <th className="py-2 pr-4 font-medium text-right">Review</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b border-border/60 hover:bg-accent/40">
                    <td className="py-2.5 pr-4 font-mono text-xs">{o.poNo}</td>
                    <td className="py-2.5 pr-4 truncate max-w-[16rem]">{o.supplierName ?? "—"}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">₹{Number(o.grandTotal).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">{fmtDate(o.expectedBy)}</td>
                    <td className="py-2.5 pr-4 text-right">
                      <Link href={`/dashboard/purchase/orders/${o.id}`} className="text-primary hover:underline text-xs font-medium">Review →</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

