"use client";

import Link from "next/link";
import { DocumentPdfButton, SectionCard } from "@nimasu/ui";
import { AIContextPanel, type ContextSignal } from "@nimasu/qk-shared/ui-kit";
import type { QkDocument } from "@nimasu/types";
import { ArrowLeft, PackageCheck } from "lucide-react";
import { SalesOrderStatusActions } from "./SalesOrderStatusActions";
import { FulfillmentForm } from "./FulfillmentForm";

interface SalesOrderRow {
  id: string;
  soNo: string;
  status: string;
  orderDate: Date | string;
  expectedDispatchAt: Date | string | null;
  subtotal: string;
  taxTotal: string;
  grandTotal: string;
  notes?: string | null;
  terms?: string | null;
}
interface SoItemRow {
  id: string;
  description: string;
  hsn?: string | null;
  qty: string;
  uom?: string | null;
  rate: string;
  taxRate: string;
  fulfilledQty: string;
}
interface PartyRow {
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
  bankName?: string | null;
  bankAccountNo?: string | null;
  bankIfsc?: string | null;
  bankBranch?: string | null;
}
interface FulfillmentRow {
  id: string;
  soItemId: string | null;
  qty: string;
  note: string | null;
  fulfilledAt: Date | string;
}

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300",
  confirmed: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  in_production: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400",
  ready: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  dispatched: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400",
  closed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  cancelled: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
};

export function SalesOrderDetailView({
  editor,
  so,
  items,
  party,
  fulfillments,
  profile,
  tenantName,
  canUpdate = false,
  canFulfill = false,
}: {
  editor?: React.ReactNode;
  so: SalesOrderRow;
  items: SoItemRow[];
  party: PartyRow | null;
  fulfillments: FulfillmentRow[];
  profile: CompanyProfileRow | null | undefined;
  tenantName: string;
  canUpdate?: boolean;
  canFulfill?: boolean;
}) {
  const doc: QkDocument = {
    // No sales_order type in QkDocumentType; "invoice" is the closest category.
    // The renderer keys the heading off `title`, so it displays as an order confirmation.
    type: "invoice",
    title: "Order Confirmation",
    number: so.soNo,
    date: new Date(so.orderDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
    currency: "INR",
    seller: {
      legalName: profile?.legalName ?? tenantName,
      name: profile?.tradeName ?? profile?.legalName ?? tenantName,
      ...(profile?.gstin ? { gstin: profile.gstin } : {}),
      ...(profile?.stateCode ? { stateCode: profile.stateCode } : {}),
      ...(profile ? { address: [profile.addressLine1, profile.addressLine2, profile.city, profile.state, profile.pincode].filter(Boolean).join(", ") } : {}),
      ...(profile?.phone ? { phone: profile.phone } : {}),
      ...(profile?.email ? { email: profile.email } : {}),
      ...(profile?.bankName ? { bankName: profile.bankName } : {}),
      ...(profile?.bankAccountNo ? { bankAccountNo: profile.bankAccountNo } : {}),
      ...(profile?.bankIfsc ? { bankIfsc: profile.bankIfsc } : {}),
      ...(profile?.bankBranch ? { bankBranch: profile.bankBranch } : {}),
    },
    buyer: {
      name: party?.name ?? "—",
      ...(party?.gstin ? { gstin: party.gstin } : {}),
      ...(party?.stateCode ? { stateCode: party.stateCode } : {}),
      ...(party ? { address: [party.billingAddress, party.city, party.state, party.pincode].filter(Boolean).join(", ") } : {}),
    },
    lines: items.map((it) => ({
      description: it.description,
      ...(it.hsn ? { hsn: it.hsn } : {}),
      qty: Number(it.qty),
      ...(it.uom ? { uom: it.uom } : {}),
      rate: Number(it.rate),
      taxRate: Number(it.taxRate),
    })),
    ...(so.notes ? { notes: so.notes } : {}),
    ...(so.terms ? { terms: so.terms } : {}),
  };

  const fulfillLines = items.map((it) => ({ id: it.id, description: it.description, qty: it.qty, fulfilledQty: it.fulfilledQty }));

  const signals: ContextSignal[] = [
    { label: "Fulfillment stage", detail: so.status.replace(/_/g, " "), icon: "activity", tone: so.status === "closed" ? "success" : so.status === "cancelled" ? "danger" : "neutral" },
    { label: "Order value", detail: `₹${Number(so.grandTotal).toLocaleString("en-IN")}`, icon: "rupee" },
    { label: "Dispatch", detail: so.expectedDispatchAt ? new Date(so.expectedDispatchAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "Not set", icon: "truck", tone: "neutral" },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_20rem] gap-6 items-start">
      <div className="min-w-0 max-w-4xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <Link href="/dashboard/sales-orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to sales orders
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground font-mono">{so.soNo}</h1>
            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_BADGE[so.status] ?? ""}`}>{so.status.replace("_", " ")}</span>
          </div>
          <p className="text-muted-foreground mt-1">{party?.name ?? "—"}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DocumentPdfButton doc={doc} label="Export / Print PDF" />
          <SalesOrderStatusActions id={so.id} status={so.status} canUpdate={canUpdate} />
          {canFulfill && so.status !== "draft" && so.status !== "cancelled" && (
            <FulfillmentForm soId={so.id} lines={fulfillLines} />
          )}
        </div>
      </div>

      <SectionCard title="Line items">
        {editor ?? (<>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-4">Description</th>
                <th className="py-2 pr-4 text-right">Ordered</th>
                <th className="py-2 pr-4 text-right">Fulfilled</th>
                <th className="py-2 pr-4 text-right">Rate</th>
                <th className="py-2 pr-4 text-right">Tax %</th>
                <th className="py-2 pr-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const amount = Number(it.qty) * Number(it.rate);
                const done = Number(it.fulfilledQty) >= Number(it.qty);
                return (
                  <tr key={it.id} className="border-b border-border/30">
                    <td className="py-2.5 pr-4">{it.description}{it.hsn ? <span className="text-muted-foreground text-xs"> · HSN {it.hsn}</span> : null}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{Number(it.qty)} {it.uom ?? ""}</td>
                    <td className={`py-2.5 pr-4 text-right tabular-nums ${done ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>{Number(it.fulfilledQty)}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">₹{Number(it.rate).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-muted-foreground">{Number(it.taxRate)}%</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums font-medium">₹{amount.toLocaleString("en-IN")}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-border"><td className="py-2 pr-4 text-right text-muted-foreground" colSpan={5}>Subtotal</td><td className="py-2 pr-4 text-right tabular-nums">₹{Number(so.subtotal).toLocaleString("en-IN")}</td></tr>
              <tr><td className="py-1 pr-4 text-right text-muted-foreground" colSpan={5}>Tax</td><td className="py-1 pr-4 text-right tabular-nums">₹{Number(so.taxTotal).toLocaleString("en-IN")}</td></tr>
              <tr className="font-semibold"><td className="py-2 pr-4 text-right" colSpan={5}>Grand Total</td><td className="py-2 pr-4 text-right tabular-nums">₹{Number(so.grandTotal).toLocaleString("en-IN")}</td></tr>
            </tfoot>
          </table>
        </div>
      </>)}
      </SectionCard>

      <div className="mt-4">
        <SectionCard title="Fulfillment history" icon={PackageCheck}>
          {fulfillments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No fulfillments recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border/40 text-sm">
              {fulfillments.map((f) => {
                const line = items.find((it) => it.id === f.soItemId);
                return (
                  <li key={f.id} className="py-2.5 flex items-center justify-between gap-4">
                    <span>{line?.description ?? "—"}{f.note ? <span className="text-muted-foreground"> · {f.note}</span> : null}</span>
                    <span className="flex items-center gap-4 shrink-0">
                      <span className="tabular-nums font-medium">{Number(f.qty)}</span>
                      <span className="text-xs text-muted-foreground">{new Date(f.fulfilledAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>
      </div>

      <aside className="xl:sticky xl:top-2">
        <AIContextPanel
          recordType="sales_order"
          recordLabel={so.soNo}
          record={{
            id: so.id,
            soNo: so.soNo,
            status: so.status,
            customer: party?.name ?? null,
            grandTotal: so.grandTotal,
            itemCount: items.length,
            expectedDispatchAt: so.expectedDispatchAt,
          }}
          signals={signals}
        />
      </aside>
    </div>
  );
}

