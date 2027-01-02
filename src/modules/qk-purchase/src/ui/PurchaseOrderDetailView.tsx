"use client";

import Link from "next/link";
import { DocumentPdfButton, SectionCard } from "@nimasu/ui";
import { AIContextPanel, type ContextSignal } from "@nimasu/qk-shared/ui-kit";
import type { QkDocument } from "@nimasu/types";
import { ArrowLeft, History } from "lucide-react";
import { PurchaseOrderStatusActions } from "./PurchaseOrderStatusActions";
import { PO_STATUS_BADGE, poStatusLabel } from "./PurchaseOrderListView";

interface PoRow {
  id: string;
  poNo: string;
  status: string;
  orderDate: Date | string;
  expectedBy: Date | string | null;
  subtotal: string;
  taxTotal: string;
  grandTotal: string;
  notes?: string | null;
  terms?: string | null;
}
interface PoItemRow {
  id: string;
  description: string;
  hsn?: string | null;
  qty: string;
  uom?: string | null;
  rate: string;
  taxRate: string;
  receivedQty: string;
}
interface SupplierRow {
  name: string;
  gstin?: string | null;
  stateCode?: string | null;
  billingAddress?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
}
interface CompanyProfileRow {
  legalName: string;
  tradeName?: string | null;
  gstin?: string | null;
  stateCode?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  phone?: string | null;
  email?: string | null;
}
interface ApprovalRow {
  id: string;
  decision: string;
  level: number;
  note: string | null;
  decidedAt: Date | string;
}

export function PurchaseOrderDetailView({
  po,
  items,
  supplier,
  approvals,
  profile,
  tenantName,
  canApprove = false,
  canSubmit = false,
}: {
  po: PoRow;
  items: PoItemRow[];
  supplier: SupplierRow | null;
  approvals: ApprovalRow[];
  profile: CompanyProfileRow | null | undefined;
  tenantName: string;
  canApprove?: boolean;
  canSubmit?: boolean;
}) {
  // Buyer is us (the factory); seller is the supplier — the inverse of a sales doc.
  const doc: QkDocument = {
    type: "invoice",
    title: "Purchase Order",
    number: po.poNo,
    date: new Date(po.orderDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
    currency: "INR",
    seller: {
      name: supplier?.name ?? "—",
      legalName: supplier?.name ?? "—",
      ...(supplier?.gstin ? { gstin: supplier.gstin } : {}),
      ...(supplier?.stateCode ? { stateCode: supplier.stateCode } : {}),
      ...(supplier ? { address: [supplier.billingAddress, supplier.city, supplier.state, supplier.pincode].filter(Boolean).join(", ") } : {}),
    },
    buyer: {
      name: profile?.tradeName ?? profile?.legalName ?? tenantName,
      ...(profile?.gstin ? { gstin: profile.gstin } : {}),
      ...(profile?.stateCode ? { stateCode: profile.stateCode } : {}),
      ...(profile ? { address: [profile.addressLine1, profile.addressLine2, profile.city, profile.state, profile.pincode].filter(Boolean).join(", ") } : {}),
    },
    lines: items.map((it) => ({
      description: it.description,
      ...(it.hsn ? { hsn: it.hsn } : {}),
      qty: Number(it.qty),
      ...(it.uom ? { uom: it.uom } : {}),
      rate: Number(it.rate),
      taxRate: Number(it.taxRate),
    })),
    ...(po.notes ? { notes: po.notes } : {}),
    ...(po.terms ? { terms: po.terms } : {}),
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_20rem] gap-6 items-start">
      <div className="min-w-0 max-w-4xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <Link href="/dashboard/purchase/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to purchase orders
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground font-mono">{po.poNo}</h1>
            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${PO_STATUS_BADGE[po.status] ?? ""}`}>{poStatusLabel(po.status)}</span>
          </div>
          <p className="text-muted-foreground mt-1">{supplier?.name ?? "—"}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DocumentPdfButton doc={doc} label="Export / Print PDF" />
          <PurchaseOrderStatusActions id={po.id} status={po.status} canApprove={canApprove} canSubmit={canSubmit} />
        </div>
      </div>

      <SectionCard title="Line items">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-4">Description</th>
                <th className="py-2 pr-4 text-right">Ordered</th>
                <th className="py-2 pr-4 text-right">Received</th>
                <th className="py-2 pr-4 text-right">Rate</th>
                <th className="py-2 pr-4 text-right">Tax %</th>
                <th className="py-2 pr-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const amount = Number(it.qty) * Number(it.rate);
                const done = Number(it.receivedQty) >= Number(it.qty);
                return (
                  <tr key={it.id} className="border-b border-border/30">
                    <td className="py-2.5 pr-4">{it.description}{it.hsn ? <span className="text-muted-foreground text-xs"> · HSN {it.hsn}</span> : null}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{Number(it.qty)} {it.uom ?? ""}</td>
                    <td className={`py-2.5 pr-4 text-right tabular-nums ${done ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>{Number(it.receivedQty)}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">₹{Number(it.rate).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-muted-foreground">{Number(it.taxRate)}%</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums font-medium">₹{amount.toLocaleString("en-IN")}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-border"><td className="py-2 pr-4 text-right text-muted-foreground" colSpan={5}>Subtotal</td><td className="py-2 pr-4 text-right tabular-nums">₹{Number(po.subtotal).toLocaleString("en-IN")}</td></tr>
              <tr><td className="py-1 pr-4 text-right text-muted-foreground" colSpan={5}>Tax</td><td className="py-1 pr-4 text-right tabular-nums">₹{Number(po.taxTotal).toLocaleString("en-IN")}</td></tr>
              <tr className="font-semibold"><td className="py-2 pr-4 text-right" colSpan={5}>Grand Total</td><td className="py-2 pr-4 text-right tabular-nums">₹{Number(po.grandTotal).toLocaleString("en-IN")}</td></tr>
            </tfoot>
          </table>
        </div>
      </SectionCard>

      <div className="mt-4">
        <SectionCard title="Approval history" icon={History}>
          {approvals.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Not submitted for approval yet.</p>
          ) : (
            <ul className="divide-y divide-border/40 text-sm">
              {approvals.map((a) => (
                <li key={a.id} className="py-2.5 flex items-center justify-between gap-4">
                  <span className="capitalize">{a.decision}{a.note ? <span className="text-muted-foreground"> · {a.note}</span> : null}</span>
                  <span className="text-xs text-muted-foreground">{new Date(a.decidedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
      </div>

      <aside className="xl:sticky xl:top-2">
        <AIContextPanel
          recordType="purchase_order"
          recordLabel={po.poNo}
          record={{
            id: po.id,
            poNo: po.poNo,
            status: po.status,
            supplier: supplier?.name ?? null,
            grandTotal: po.grandTotal,
            itemCount: items.length,
            approvals: approvals.length,
          }}
          signals={[
            { label: "Status", detail: poStatusLabel(po.status), icon: "activity", tone: po.status === "received" ? "success" : po.status === "rejected" || po.status === "cancelled" ? "danger" : po.status === "pending" ? "warning" : "neutral" },
            { label: "Order value", detail: `₹${Number(po.grandTotal).toLocaleString("en-IN")}`, icon: "rupee" },
            { label: "Approvals", detail: `${approvals.length} event(s)`, icon: "clipboard-check" },
          ] satisfies ContextSignal[]}
        />
      </aside>
    </div>
  );
}

