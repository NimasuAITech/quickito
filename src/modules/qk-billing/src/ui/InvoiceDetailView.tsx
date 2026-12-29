"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DocumentPdfButton } from "@nimasu/ui";
import type { QkDocument } from "@nimasu/types";
import {
  PageHeader,
  StatusBadge,
  DataTable,
  moneyInr,
  dateShort,
  type Column,
  type StatusTone,
} from "@nimasu/qk-shared/ui-kit";
import { Receipt, ArrowLeft, CheckCircle2, XCircle } from "lucide-react";

const STATUS_TONE: Record<string, StatusTone> = {
  draft: "neutral",
  finalised: "success",
  cancelled: "danger",
};

const LOG_TONE: Record<string, StatusTone> = {
  success: "success",
  failed: "danger",
  pending: "warning",
};

const ACTION_LABEL: Record<string, string> = {
  generate_irn: "Generate IRN",
  cancel_irn: "Cancel IRN",
  generate_eway: "Generate E-way",
  cancel_eway: "Cancel E-way",
  get_einvoice: "Fetch E-invoice",
};

export function InvoiceDetailView({
  invoice,
  items,
  party,
  so,
  profile,
  tenantName,
  complianceStatus,
  einvoiceLogs,
  canUpdate,
  canCancel,
  canCompliance,
  canEway,
  canCancelIrn,
  editor,
}: {
  invoice: {
    id: string;
    invoiceNo: string;
    status: string;
    invoiceDate: Date | string;
    dueDate: Date | string | null;
    subtotal: string;
    taxTotal: string;
    cgstTotal: string;
    sgstTotal: string;
    igstTotal: string;
    grandTotal: string;
    amountPaid: string;
    terms?: string | null;
    notes?: string | null;
    meta?: Record<string, string> | null;
  };
  items: any[];
  party: {
    name: string;
    gstin?: string | null;
    stateCode?: string | null;
    billingAddress?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
  } | null;
  so: { id: string; soNo: string } | null;
  profile?: {
    legalName?: string | null;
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
  } | null;
  tenantName?: string;
  complianceStatus: {
    mode: string;
    credentialsConfigured: boolean;
    irn?: string | null;
    ackNo?: string | null;
    ackDate?: Date | string | null;
    ewayBillNo?: string | null;
    ewayValidUpto?: Date | string | null;
  } | null;
  einvoiceLogs: any[];
  canUpdate: boolean;
  canCancel: boolean;
  canCompliance: boolean;
  canEway: boolean;
  canCancelIrn: boolean;
  editor?: React.ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isDraft = invoice.status === "draft";
  const isFinalised = invoice.status === "finalised";
  const outstanding = Math.max(0, Number(invoice.grandTotal) - Number(invoice.amountPaid));

  const sellerName = profile?.legalName ?? tenantName ?? "Quickito";
  const doc: QkDocument = {
    type: "invoice",
    title: "Tax Invoice",
    number: invoice.invoiceNo,
    date: dateShort(invoice.invoiceDate),
    ...(invoice.dueDate ? { dueDate: dateShort(invoice.dueDate) } : {}),
    currency: "INR",
    seller: {
      legalName: sellerName,
      name: profile?.tradeName ?? sellerName,
      ...(profile?.gstin ? { gstin: profile.gstin } : {}),
      ...(profile?.stateCode ? { stateCode: profile.stateCode } : {}),
      ...(profile
        ? {
            address: [profile.addressLine1, profile.addressLine2, profile.city, profile.state, profile.pincode]
              .filter(Boolean)
              .join(", "),
          }
        : {}),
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
      ...(party
        ? {
            address: [party.billingAddress, party.city, party.state, party.pincode]
              .filter(Boolean)
              .join(", "),
          }
        : {}),
    },
    lines: items.map((it) => ({
      description: it.description,
      ...(it.hsn ? { hsn: it.hsn } : {}),
      qty: Number(it.qty),
      ...(it.uom ? { uom: it.uom } : {}),
      rate: Number(it.rate),
      taxRate: Number(it.taxRate),
    })),
    ...(invoice.notes ? { notes: invoice.notes } : {}),
    ...(invoice.terms ? { terms: invoice.terms } : {}),
    ...(complianceStatus?.irn ? { irn: complianceStatus.irn } : {}),
    ...(complianceStatus?.ewayBillNo ? { ewayBillNo: complianceStatus.ewayBillNo } : {}),
  };

  async function changeStatus(status: "finalised" | "cancelled") {
    if (status === "cancelled" && !confirm("Cancel this invoice? This cannot be undone.")) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/qk/invoices/${invoice.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Action failed");
      window.dispatchEvent(new Event("qk:notifications-refresh"));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  const itemColumns: Column<any>[] = [
    { key: "description", header: "Description", render: (it) => <span className="font-medium text-foreground">{it.description}</span> },
    { key: "hsn", header: "HSN", render: (it) => <span className="font-mono text-xs text-muted-foreground">{it.hsn ?? "—"}</span> },
    { key: "qty", header: "Qty", align: "right", render: (it) => `${it.qty}${it.uom ? ` ${it.uom}` : ""}` },
    { key: "rate", header: "Rate", align: "right", render: (it) => moneyInr(it.rate) },
    { key: "taxRate", header: "Tax %", align: "right", render: (it) => `${it.taxRate}%` },
    { key: "lineTotal", header: "Total", align: "right", render: (it) => <span className="font-semibold">{moneyInr(it.lineTotal)}</span> },
  ];

  const logColumns: Column<any>[] = [
    { key: "action", header: "Action", render: (e) => ACTION_LABEL[e.action] ?? e.action },
    { key: "status", header: "Status", render: (e) => <StatusBadge status={e.status} toneMap={LOG_TONE} /> },
    { key: "irn", header: "IRN", render: (e) => <span className="font-mono text-xs">{e.irn ?? "—"}</span> },
    {
      key: "error",
      header: "Error",
      render: (e) => (
        <span className="text-xs text-rose-600 dark:text-rose-400">
          {e.errorCode ? `${e.errorCode}: ${e.errorMessage ?? ""}` : "—"}
        </span>
      ),
    },
    { key: "createdAt", header: "When", render: (e) => dateShort(e.createdAt) },
  ];

  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <Link
          href="/dashboard/billing/invoices"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to invoices
        </Link>

        <PageHeader
          eyebrow="Commercial · Tax Invoice"
          eyebrowIcon={Receipt}
          title={invoice.invoiceNo}
          {...(party ? { subtitle: `Customer: ${party.name}${so ? ` · Against ${so.soNo}` : ""}` } : {})}
          actions={
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <StatusBadge status={invoice.status} toneMap={STATUS_TONE} />
              {complianceStatus?.irn && (
                <StatusBadge status="irn" toneMap={{ irn: "info" }} label="IRN Issued" />
              )}
              {complianceStatus?.ewayBillNo && (
                <StatusBadge status="eway" toneMap={{ eway: "info" }} label="E-way Active" />
              )}
              <DocumentPdfButton doc={doc} label="Export / Print PDF" />
              {isDraft && canUpdate && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => changeStatus("finalised")}
                  className="qk-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Finalise invoice
                </button>
              )}
              {(isDraft || isFinalised) && canCancel && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => changeStatus("cancelled")}
                  className="h-9 px-3 rounded-lg border border-rose-300 dark:border-rose-500/40 text-rose-600 dark:text-rose-400 bg-card text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors disabled:opacity-60"
                >
                  <XCircle className="h-3.5 w-3.5" /> Cancel
                </button>
              )}
              {isFinalised && canCompliance && !complianceStatus?.irn && (
                <form action={`/api/qk/invoices/${invoice.id}/generate-einvoice`} method="POST">
                  <button type="submit" className="h-9 px-3 rounded-lg bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 transition-colors" data-track="invoice:generate-irn">
                    Generate IRN
                  </button>
                </form>
              )}
              {isFinalised && canEway && complianceStatus?.irn && !complianceStatus?.ewayBillNo && (
                <form action={`/api/qk/invoices/${invoice.id}/generate-eway`} method="POST">
                  <button type="submit" className="h-9 px-3 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors" data-track="invoice:generate-eway">
                    Generate E-way
                  </button>
                </form>
              )}
              {isFinalised && canCancelIrn && complianceStatus?.irn && (
                <form action={`/api/qk/invoices/${invoice.id}/cancel-einvoice`} method="POST">
                  <button type="submit" className="h-9 px-3 rounded-lg border border-rose-300 text-rose-600 text-xs font-semibold hover:bg-rose-50 transition-colors" data-track="invoice:cancel-irn">
                    Cancel IRN
                  </button>
                </form>
              )}
            </div>
          }
        />
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-500/10 dark:border-rose-500/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Invoice Details */}
        <div className="lg:col-span-2 qk-data-card p-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-4">
            Invoice Details
          </h2>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 text-sm">
            <div>
              <dt className="text-[11px] text-muted-foreground">Customer</dt>
              <dd className="font-semibold text-foreground mt-0.5">{party?.name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Sales Order</dt>
              <dd className="mt-0.5 font-mono text-xs">
                {so ? (
                  <Link href={`/dashboard/sales-orders/${so.id}`} className="text-primary hover:underline">
                    {so.soNo}
                  </Link>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Invoice Date</dt>
              <dd className="text-foreground mt-0.5">{dateShort(invoice.invoiceDate)}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Due Date</dt>
              <dd className="text-foreground mt-0.5">{dateShort(invoice.dueDate)}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Subtotal</dt>
              <dd className="text-foreground mt-0.5 tabular-nums">{moneyInr(invoice.subtotal)}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Tax Total</dt>
              <dd className="text-foreground mt-0.5 tabular-nums">{moneyInr(invoice.taxTotal)}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Grand Total</dt>
              <dd className="text-xl font-extrabold text-foreground mt-0.5 tabular-nums">
                {moneyInr(invoice.grandTotal)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Outstanding</dt>
              <dd className={`text-xl font-extrabold mt-0.5 tabular-nums ${outstanding > 0 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`}>
                {invoice.status === "cancelled" ? "—" : moneyInr(outstanding)}
              </dd>
            </div>
          </dl>
          {(invoice.notes || invoice.terms) && (
            <div className="mt-4 pt-4 border-t border-border/60 grid sm:grid-cols-2 gap-4 text-xs">
              {invoice.notes && (
                <div>
                  <span className="font-semibold text-muted-foreground">Notes:</span>{" "}
                  <span className="text-foreground">{invoice.notes}</span>
                </div>
              )}
              {invoice.terms && (
                <div>
                  <span className="font-semibold text-muted-foreground">Terms:</span>{" "}
                  <span className="text-foreground">{invoice.terms}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* E-invoice / Compliance */}
        <div className="qk-data-card p-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-4">
            E-invoice / Compliance
          </h2>
          {!complianceStatus ? (
            <p className="text-xs text-muted-foreground">Compliance data unavailable.</p>
          ) : (
            <dl className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Mode</dt>
                <dd className="flex items-center gap-1.5">
                  <StatusBadge
                    status={complianceStatus.mode}
                    toneMap={{ mock: "neutral", sandbox: "warning", production: "success" }}
                  />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">IRN</dt>
                <dd className="mt-0.5 font-mono break-all text-foreground">{complianceStatus.irn ?? "—"}</dd>
              </div>
              {complianceStatus.ackNo && (
                <div>
                  <dt className="text-muted-foreground">ACK No</dt>
                  <dd className="mt-0.5 font-mono text-foreground">{complianceStatus.ackNo}</dd>
                </div>
              )}
              <div>
                <dt className="text-muted-foreground">E-way Bill</dt>
                <dd className="mt-0.5 font-mono text-foreground">{complianceStatus.ewayBillNo ?? "—"}</dd>
              </div>
            </dl>
          )}
          {!complianceStatus?.credentialsConfigured && (
            <Link href="/dashboard/settings/compliance" className="block mt-4 text-xs font-semibold text-primary hover:underline">
              Configure GSP credentials →
            </Link>
          )}
        </div>
      </div>

      {/* Line Items (Editable in Draft state, read-only table otherwise) */}
      <div className="qk-data-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Line Items {isDraft && canUpdate ? "· Editable (Draft)" : ""}
          </h2>
        </div>
        {isDraft && editor ? (
          <div className="p-4">{editor}</div>
        ) : (
          <DataTable
            columns={itemColumns}
            rows={items}
            getRowKey={(it, idx) => it.id ?? String(idx)}
            emptyText="No line items."
          />
        )}
      </div>

      {/* E-invoice Audit Log */}
      <div className="qk-data-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            E-invoice Log
          </h2>
        </div>
        <DataTable
          columns={logColumns}
          rows={einvoiceLogs}
          getRowKey={(e) => e.id}
          emptyText="No compliance actions recorded."
        />
      </div>
    </div>
  );
}
