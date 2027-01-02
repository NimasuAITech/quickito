"use client";

import { INQUIRY_FIELDS, ITEM_FIELDS } from "./inquiry-fields";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@nimasu/ui";
import {
  Sheet,
  SheetHeader,
  SheetBody,
  SheetFooter,
  Stepper,
  AiImportButton,
  type ExtractionCandidate,
} from "@nimasu/qk-shared/ui-kit";
import { Plus, Trash2, Check } from "lucide-react";

export interface PartyOption {
  id: string;
  name: string;
}

interface LineItem {
  description: string;
  qty: string;
  uom: string;
  meta?: Record<string, string>;
}

const inputClass =
  "w-full border border-border bg-card text-foreground rounded-lg px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary transition-shadow";

const STEPS = [
  { id: "details", label: "Inquiry details", hint: "Customer & ownership" },
  { id: "requirements", label: "Requirements", hint: "Items & specs" },
  { id: "review", label: "Review", hint: "Confirm & create" },
];

export function EnquiryCreateSheet({
  parties,
  open,
  onOpenChange,
}: {
  parties: PartyOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiFilled, setAiFilled] = useState<Set<string>>(new Set());

  const [subject, setSubject] = useState("");
  const [partyId, setPartyId] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [contactName, setContactName] = useState("");
  const [newPartyName, setNewPartyName] = useState("");
  const [newPartyPhone, setNewPartyPhone] = useState("");
  const [isNewParty, setIsNewParty] = useState(false);
  const [details, setDetails] = useState("");
  const [expectedValue, setExpectedValue] = useState("");
  const [nextFollowUpAt, setNextFollowUpAt] = useState("");
  const [meta, setMeta] = useState<Record<string, string>>({});
  const [items, setItems] = useState<LineItem[]>([]);
  const [catalogItems, setCatalogItems] = useState<
    { id: string; code: string; name: string; uomCode: string }[]
  >([]);
  const [uomOptions, setUomOptions] = useState<string[]>(["PCS", "NOS", "KG", "MTR", "SET", "LOT", "BOX"]);

  useEffect(() => {
    if (!open) return;
    fetch("/api/qk/inventory/items")
      .then((r) => (r.ok ? r.json() : { items: [], uoms: [] }))
      .then((d: { items?: { id: string; code: string; name: string; uomCode: string }[]; uoms?: { code: string }[] }) => {
        if (Array.isArray(d.items)) setCatalogItems(d.items);
        if (Array.isArray(d.uoms) && d.uoms.length > 0) {
          setUomOptions(Array.from(new Set(d.uoms.map((u) => u.code.toUpperCase()))));
        }
      })
      .catch(() => {});
  }, [open]);

  function reset() {
    setStep(0);
    setSubject("");
    setPartyId("");
    setCountryCode("+91");
    setContactName("");
    setNewPartyName("");
    setNewPartyPhone("");
    setIsNewParty(false);
    setDetails("");
    setExpectedValue("");
    setNextFollowUpAt("");
    setItems([]);
    setMeta({});
    setError(null);
    setAiFilled(new Set());
  }

  function close() {
    onOpenChange(false);
    reset();
  }

  function updateItem(i: number, key: keyof LineItem, value: string) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, [key]: value } : it)));
  }

  // Map an AI extraction candidate onto the form + remember which fields it set.
  function applyCandidate(c: ExtractionCandidate) {
    const f = c.fields;
    const filled = new Set<string>();
    if (typeof f.subject === "string") { setSubject(f.subject); filled.add("subject"); }
    if (typeof f.contactName === "string") { setContactName(f.contactName); filled.add("contactName"); }
    if (typeof f.details === "string") { setDetails(f.details); filled.add("details"); }
    if (typeof f.expectedDate === "string") { setNextFollowUpAt(f.expectedDate); filled.add("nextFollowUpAt"); }
    // Match customer by name against the party list.
    if (typeof f.partyName === "string") {
      const match = parties.find((p) => p.name.toLowerCase() === (f.partyName as string).toLowerCase());
      if (match) { setPartyId(match.id); filled.add("partyId"); }
    }
    if (Array.isArray(f.items) && f.items.length > 0) {
      setItems(
        (f.items as Record<string, unknown>[]).map((it) => ({
          description: String(it.description ?? ""),
          qty: it.qty != null ? String(it.qty) : "1",
          uom: it.uom != null ? String(it.uom) : "",
        }))
      );
      filled.add("items");
    }
    setAiFilled(filled);
  }

  const aiRing = (key: string) =>
    aiFilled.has(key) ? "ring-2 ring-primary/40 border-primary" : "";

  async function submit() {
    if (!subject.trim()) {
      setError("Subject is required");
      setStep(0);
      return;
    }
    if (contactName && !/^[0-9]{7,15}$/.test(contactName)) {
      setError("Phone number must contain 7 to 15 digits only");
      setStep(0);
      return;
    }
    if (meta.owner && !/^[A-Za-z\s]+$/.test(meta.owner.trim())) {
      setError("Customer Owner must contain alphabets only (no numbers or special characters)");
      setStep(0);
      return;
    }
    setBusy(true);
    setError(null);
    const formattedPhone = contactName ? `${countryCode} ${contactName}` : null;
    try {
      const res = await fetch("/api/qk/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          meta,
          source: meta.source || null,
          partyId: !isNewParty && partyId ? partyId : null,
          newParty: isNewParty && newPartyName.trim()
            ? {
                name: newPartyName.trim(),
                phone: (newPartyPhone.trim() || contactName) || null,
                countryCode,
                customerOwner: meta.owner?.trim() || null,
              }
            : null,
          contactName: formattedPhone,
          details: details || null,
          expectedValue: expectedValue || null,
          nextFollowUpAt: nextFollowUpAt || null,
          items: items
            .filter((it) => it.description.trim())
            .map((it) => ({ description: it.description, qty: it.qty || "1", uom: it.uom || null })),
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed to create enquiry");
      const json = await res.json().catch(() => ({}));
      close();
      if (json.data?.id) router.push(`/dashboard/enquiries/${json.data.id}`);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create enquiry");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <SheetHeader
        eyebrow="Commercial · Sales inquiry"
        title="Create sales inquiry"
        description="Capture customer demand and route it for technical qualification."
        onClose={close}
      />
      <Stepper steps={STEPS} current={step} completed={Array.from({ length: step }, (_, i) => i)} onStepClick={setStep} />

      <SheetBody>
        {error && (
          <div className="mb-4 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 px-3 py-2 text-sm">
            {error}
          </div>
        )}

        {step === 0 && (
          <div className="space-y-4">
            <AiImportButton docType="sales_inquiry" onCandidate={applyCandidate} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-foreground">Customer</label>
                  <button
                    type="button"
                    onClick={() => { setIsNewParty((v) => !v); setPartyId(""); setNewPartyName(""); setNewPartyPhone(""); }}
                    className="text-[11px] text-primary hover:underline"
                  >
                    {isNewParty ? "← Select existing" : "+ New customer"}
                  </button>
                </div>
                {isNewParty ? (
                  <div className="space-y-2">
                    <input
                      value={newPartyName}
                      onChange={(e) => setNewPartyName(e.target.value)}
                      placeholder="Customer / company name *"
                      className={`${inputClass}`}
                    />
                    <input
                      value={newPartyPhone}
                      onChange={(e) => setNewPartyPhone(e.target.value)}
                      placeholder="Phone (optional)"
                      className={inputClass}
                    />
                  </div>
                ) : (
                  <select value={partyId} onChange={(e) => setPartyId(e.target.value)} className={`${inputClass} ${aiRing("partyId")}`}>
                    <option value="">— Select customer —</option>
                    {Array.from(new Map(parties.map((p) => [p.name.trim().toLowerCase(), p])).values()).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Phone number</label>
                <div className="flex gap-2">
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-24 shrink-0 border border-border bg-card text-foreground rounded-lg px-2 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary"
                  >
                    <option value="+91">+91 (IN)</option>
                    <option value="+1">+1 (US)</option>
                    <option value="+44">+44 (UK)</option>
                    <option value="+971">+971 (AE)</option>
                    <option value="+65">+65 (SG)</option>
                    <option value="+49">+49 (DE)</option>
                    <option value="+61">+61 (AU)</option>
                    <option value="+81">+81 (JP)</option>
                  </select>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={15}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value.replace(/\D/g, ""))}
                    placeholder="Digits only (e.g. 9876543210)"
                    className={`${inputClass} ${aiRing("contactName")}`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Customer Owner</label>
                <input
                  type="text"
                  value={meta.owner ?? ""}
                  onChange={(e) => setMeta({ ...meta, owner: e.target.value.replace(/[^A-Za-z\s]/g, "") })}
                  placeholder="Alphabets only"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Expected value (₹)</label>
                <input type="number" value={expectedValue} onChange={(e) => setExpectedValue(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Response due</label>
                <input type="date" value={nextFollowUpAt} onChange={(e) => setNextFollowUpAt(e.target.value)} className={`${inputClass} ${aiRing("nextFollowUpAt")}`} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                Inquiry subject <span className="text-rose-500">*</span>
              </label>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} className={`${inputClass} ${aiRing("subject")}`} placeholder="e.g. Drive shaft housing — annual requirement" />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Customer requirement</label>
              <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={4} className={`w-full border border-border bg-card text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary ${aiRing("details")}`} />
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold text-foreground">Requested items</label>
                <Button type="button" variant="outline" size="sm" onClick={() => setItems((p) => [...p, { description: "", qty: "1", uom: uomOptions[0] ?? "PCS" }])}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add item
                </Button>
              </div>
              {items.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">No items added yet.</p>
              ) : (
                <div className={`space-y-2 rounded-lg ${aiFilled.has("items") ? "ring-2 ring-primary/30 p-2" : ""}`}>
                  {items.map((it, i) => (
                    <div key={i} className="grid grid-cols-6 gap-2 rounded-lg border border-border p-3">
                      {catalogItems.length > 0 && (
                        <label className="col-span-6 text-xs">
                          Select from stock inventory (optional)
                          <select
                            value=""
                            onChange={(e) => {
                              const c = catalogItems.find((x) => x.id === e.target.value);
                              if (!c) return;
                              setItems((prev) =>
                                prev.map((row, idx) =>
                                  idx === i
                                    ? { ...row, description: `${c.name} (${c.code})`, uom: c.uomCode.toLowerCase() || row.uom }
                                    : row
                                )
                              );
                            }}
                            className={`${inputClass} mt-1 bg-muted/40`}
                          >
                            <option value="">— Pick stock item —</option>
                            {catalogItems.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code} — {c.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      <label className="col-span-6 text-xs sm:col-span-3">Product / part
                        <input value={it.description} onChange={(e) => updateItem(i, "description", e.target.value)} className={inputClass} /></label>
                      <label className="col-span-3 text-xs sm:col-span-1">Qty
                        <input type="number" value={it.qty} onChange={(e) => updateItem(i, "qty", e.target.value)} className={inputClass} /></label>
                      <label className="col-span-2 text-xs sm:col-span-1">Unit
                        <select value={it.uom.toUpperCase()} onChange={(e) => updateItem(i, "uom", e.target.value)} className={inputClass}>
                          {Array.from(new Set([...(it.uom ? [it.uom.toUpperCase()] : []), ...uomOptions])).map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </label>
                      <button type="button" title="Remove item" onClick={() => setItems((p) => p.filter((_, idx) => idx !== i))} className="self-end justify-self-end p-2 text-muted-foreground hover:text-rose-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                      {ITEM_FIELDS.map(([key, label]) => (
                        <label key={key} className="col-span-3 text-xs sm:col-span-2">{label}
                          <input value={it.meta?.[key] ?? ""} onChange={(e) => setItems((p) => p.map((x, idx) => (idx === i ? { ...x, meta: { ...x.meta, [key]: e.target.value } } : x)))} className={inputClass} /></label>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {INQUIRY_FIELDS.filter((f) => f[0] === step).map(([, key, label, type]) => (
              <label key={key} className="text-sm">{label}
                <input
                  type={type ?? "text"}
                  value={meta[key] ?? ""}
                  onChange={(e) => {
                    const val = key === "owner" ? e.target.value.replace(/[^A-Za-z\s]/g, "") : e.target.value;
                    setMeta({ ...meta, [key]: val });
                  }}
                  placeholder={key === "owner" ? "Alphabets only" : undefined}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2"
                />
              </label>
            ))}
          </div>
        )}
        {step === 2 && (
          <div className="space-y-3">
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-brand-gradient grid place-items-center text-white">
                <Check className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Ready to create</p>
                <p className="text-xs text-muted-foreground">Review the summary, then create the inquiry.</p>
              </div>
            </div>
            <dl className="rounded-xl border border-border divide-y divide-border text-sm">
              <ReviewRow label="Subject" value={subject || "—"} />
              <ReviewRow label="Customer" value={isNewParty ? (newPartyName.trim() || "—") + " (new)" : (parties.find((p) => p.id === partyId)?.name ?? "—")} />
              <ReviewRow label="Contact" value={contactName || "—"} />
              <ReviewRow label="Response due" value={nextFollowUpAt || "—"} />
              <ReviewRow label="Items" value={`${items.filter((i) => i.description.trim()).length} line(s)`} />
            </dl>
          </div>
        )}
      </SheetBody>

      <SheetFooter>
        <div className="flex flex-col items-start gap-0.5">
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Not saved yet
          </span>
        </div>
        <div className="flex items-center gap-2">
          {step > 0 && (
            <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)}>Back</Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={() => setStep((s) => s + 1)} disabled={step === 0 && !subject.trim()}>
              Continue
            </Button>
          ) : (
            <Button type="button" onClick={submit} disabled={busy}>
              {busy ? "Creating…" : "Create inquiry"}
            </Button>
          )}
        </div>
      </SheetFooter>
    </Sheet>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium text-foreground text-right truncate max-w-[60%]">{value}</dd>
    </div>
  );
}

