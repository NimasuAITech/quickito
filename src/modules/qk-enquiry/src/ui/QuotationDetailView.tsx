import { DocumentPdfButton, SectionCard } from "@nimasu/ui";
import type { QkDocument } from "@nimasu/types";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AIContextPanel, type ContextSignal } from "@nimasu/qk-shared/ui-kit";
import { QuotationStatusActions } from "./QuotationStatusActions";

// Loose row shapes (match qk-enquiry getQuotation return).
interface QuotationRow {
  id: string;
  quotationNo: string;
  version: number;
  status: string;
  quoteDate: Date | string;
  subtotal: string;
  taxTotal: string;
  grandTotal: string;
  notes?: string | null;
  terms?: string | null;
}
interface QuotationItemRow {
  id: string;
  description: string;
  hsn?: string | null;
  qty: string;
  uom?: string | null;
  rate: string;
  taxRate: string;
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

export function QuotationDetailView({
  editor,
  quotation,
  items,
  party,
  profile,
  tenantName,
  canUpdate = false,
}: {
  editor?: React.ReactNode;
  quotation: QuotationRow;
  items: QuotationItemRow[];
  party: PartyRow | null;
  profile: CompanyProfileRow | null | undefined;
  tenantName: string;
  canUpdate?: boolean;
}) {
  const doc: QkDocument = {
    type: "quotation",
    title: "Quotation",
    number: `${quotation.quotationNo}${quotation.version > 1 ? ` v${quotation.version}` : ""}`,
    date: new Date(quotation.quoteDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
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
    ...(quotation.notes ? { notes: quotation.notes } : {}),
    ...(quotation.terms ? { terms: quotation.terms } : {}),
  };

  const signals: ContextSignal[] = [
    { label: "Status", detail: quotation.status, icon: "activity", tone: quotation.status === "accepted" ? "success" : quotation.status === "rejected" ? "danger" : "neutral" },
    { label: "Grand total", detail: `₹${Number(quotation.grandTotal).toLocaleString("en-IN")}`, icon: "rupee" },
    { label: "Line items", detail: `${items.length} line(s)`, icon: "calendar" },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_20rem] gap-6 items-start">
      <div className="min-w-0 max-w-3xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link href="/dashboard/quotations" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to quotations
          </Link>
          <h1 className="text-2xl font-bold text-foreground">{doc.number}</h1>
          <p className="text-muted-foreground mt-1 capitalize">{quotation.status} · {party?.name ?? "—"}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DocumentPdfButton doc={doc} label="Export / Print PDF" />
          <QuotationStatusActions id={quotation.id} status={quotation.status} canUpdate={canUpdate} />
        </div>
      </div>

      <SectionCard title="Line items">
        {editor ?? (<>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-4">Description</th>
                <th className="py-2 pr-4">HSN</th>
                <th className="py-2 pr-4 text-right">Qty</th>
                <th className="py-2 pr-4 text-right">Rate</th>
                <th className="py-2 pr-4 text-right">Tax</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className="border-b border-border/30">
                  <td className="py-2.5 pr-4">{it.description}</td>
                  <td className="py-2.5 pr-4 font-mono text-xs">{it.hsn ?? "—"}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{Number(it.qty)} {it.uom ?? ""}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">₹{Number(it.rate).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{Number(it.taxRate)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex justify-end">
          <div className="w-64 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums">₹{Number(quotation.subtotal).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span className="tabular-nums">₹{Number(quotation.taxTotal).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span></div>
            <div className="flex justify-between border-t border-border pt-1 font-semibold"><span>Total</span><span className="tabular-nums">₹{Number(quotation.grandTotal).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span></div>
          </div>
        </div>
      </>)}
      </SectionCard>

      {!editor && quotation.terms && (
        <div className="mt-4 rounded-xl border border-border/50 bg-card p-4">
          <h3 className="text-sm font-semibold text-foreground mb-1">Terms &amp; Conditions</h3>
          <p className="text-sm text-muted-foreground whitespace-pre-wrap">{quotation.terms}</p>
        </div>
      )}
      </div>

      <aside className="xl:sticky xl:top-2">
        <AIContextPanel
          recordType="quotation"
          recordLabel={doc.number}
          record={{
            id: quotation.id,
            quotationNo: quotation.quotationNo,
            status: quotation.status,
            customer: party?.name ?? null,
            grandTotal: quotation.grandTotal,
            itemCount: items.length,
            validTill: quotation.quoteDate,
          }}
          signals={signals}
        />
      </aside>
    </div>
  );
}

