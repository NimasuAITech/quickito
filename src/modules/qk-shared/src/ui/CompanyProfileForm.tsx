"use client";

import { useState } from "react";

export type CompanyProfileFormState = {
  legalName: string;
  tradeName: string;
  plantName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  country: string;
  gstin: string;
  pan: string;
  phone: string;
  email: string;
  website: string;
  bankName: string;
  bankAccountNo: string;
  bankIfsc: string;
  bankBranch: string;
  defaultTerms: string;
  policies: string;
  logoFileId: string;
};

const EMPTY: CompanyProfileFormState = {
  legalName: "", tradeName: "", plantName: "", addressLine1: "", addressLine2: "", city: "", state: "",
  stateCode: "", pincode: "", country: "India", gstin: "", pan: "", phone: "", email: "",
  website: "", bankName: "", bankAccountNo: "", bankIfsc: "", bankBranch: "",
  defaultTerms: "", policies: "", logoFileId: "",
};

function Field({
  label, name, value, onChange, placeholder, type = "text",
}: {
  label: string; name: keyof CompanyProfileFormState; value: string;
  onChange: (k: keyof CompanyProfileFormState, v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-foreground mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(name, e.target.value)}
        placeholder={placeholder}
        className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
      />
    </div>
  );
}

export function CompanyProfileForm({ initial }: { initial: CompanyProfileFormState | null }) {
  const [form, setForm] = useState<CompanyProfileFormState>(initial ?? EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  function set(k: keyof CompanyProfileFormState, v: string) {
    setForm((prev) => ({ ...prev, [k]: v }));
  }

  async function handleLogo(file: File) {
    setUploading(true);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("moduleId", "quickito");
      fd.append("access", "public");
      const res = await fetch("/api/files/upload", { method: "POST", body: fd });
      if (!res.ok) throw new Error("Logo upload failed");
      const data = await res.json();
      set("logoFileId", data.id);
      setMessage({ kind: "ok", text: "Logo uploaded." });
    } catch (err) {
      setMessage({ kind: "err", text: err instanceof Error ? err.message : "Logo upload failed" });
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/quickito/company-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Save failed");
      }
      setMessage({ kind: "ok", text: "Company profile saved." });
    } catch (err) {
      setMessage({ kind: "err", text: err instanceof Error ? err.message : "Save failed" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Identity</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Legal name *" name="legalName" value={form.legalName} onChange={set} placeholder="Acme Manufacturing Pvt Ltd" />
          <Field label="Trade name" name="tradeName" value={form.tradeName} onChange={set} placeholder="Acme Mfg" />
          <Field label="Plant / site name" name="plantName" value={form.plantName} onChange={set} placeholder="Pune Plant 01" />
          <Field label="GSTIN" name="gstin" value={form.gstin} onChange={set} placeholder="27ABCDE1234F1Z5" />
          <Field label="PAN" name="pan" value={form.pan} onChange={set} placeholder="ABCDE1234F" />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Address</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Address line 1" name="addressLine1" value={form.addressLine1} onChange={set} />
          <Field label="Address line 2" name="addressLine2" value={form.addressLine2} onChange={set} />
          <Field label="City" name="city" value={form.city} onChange={set} />
          <Field label="State" name="state" value={form.state} onChange={set} />
          <Field label="State code (GST)" name="stateCode" value={form.stateCode} onChange={set} placeholder="27" />
          <Field label="Pincode" name="pincode" value={form.pincode} onChange={set} />
          <Field label="Country" name="country" value={form.country} onChange={set} />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Contact</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Phone" name="phone" value={form.phone} onChange={set} />
          <Field label="Email" name="email" value={form.email} onChange={set} type="email" />
          <Field label="Website" name="website" value={form.website} onChange={set} />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Bank</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Bank name" name="bankName" value={form.bankName} onChange={set} />
          <Field label="Account no." name="bankAccountNo" value={form.bankAccountNo} onChange={set} />
          <Field label="IFSC" name="bankIfsc" value={form.bankIfsc} onChange={set} />
          <Field label="Branch" name="bankBranch" value={form.bankBranch} onChange={set} />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Terms &amp; Logo</h3>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Default terms &amp; conditions</label>
          <textarea
            value={form.defaultTerms}
            onChange={(e) => set("defaultTerms", e.target.value)}
            rows={4}
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Policies</label>
          <textarea
            value={form.policies}
            onChange={(e) => set("policies", e.target.value)}
            rows={3}
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Company logo</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleLogo(f); }}
            className="text-sm text-muted-foreground"
          />
          {uploading && <p className="text-xs text-muted-foreground mt-1">Uploading…</p>}
          {form.logoFileId && !uploading && (
            <p className="text-xs text-muted-foreground mt-1">Logo attached (id: {form.logoFileId.slice(0, 8)}…)</p>
          )}
        </div>
      </section>

      {message && (
        <p className={`text-sm rounded-lg px-3 py-2 ${message.kind === "ok" ? "bg-emerald-500/10 text-emerald-600" : "bg-destructive/10 text-destructive"}`}>
          {message.text}
        </p>
      )}

      <div className="flex justify-end pt-4 border-t border-border">
        <button
          type="submit"
          disabled={saving || !form.legalName.trim()}
          className="qk-btn-primary h-9 px-4 rounded-lg text-xs font-semibold transition-colors disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save company profile"}
        </button>
      </div>
    </form>
  );
}

export function CompanyProfileView({ initial }: { initial: CompanyProfileFormState | null }) {
  return (
    <div className="max-w-3xl">
      <h2 className="text-lg font-medium text-foreground mb-1">Company / Manufacturer Profile</h2>
      <p className="text-sm text-muted-foreground mb-6">
        This information is used as the seller block on every quotation, purchase order, invoice,
        delivery note, and e-way bill.
      </p>
      <CompanyProfileForm initial={initial} />
    </div>
  );
}

