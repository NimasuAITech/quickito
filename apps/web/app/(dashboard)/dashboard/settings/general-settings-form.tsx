"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check } from "lucide-react";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";

export function GeneralSettingsForm({
  initialName,
  slug,
  initialCurrency = "INR",
  initialCountry = "IN",
  isAdmin,
}: {
  initialName: string;
  slug: string;
  initialCurrency?: string;
  initialCountry?: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [currency, setCurrency] = useState(initialCurrency);
  const [country, setCountry] = useState(initialCountry);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (!name.trim() || name.trim().length < 2) {
      setError("Organisation name must be at least 2 characters");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/qk/settings/general", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          currency,
          country: country.trim().toUpperCase(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to save changes");
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError("Failed to save changes");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 space-y-5">
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Organization name
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
          }}
          readOnly={!isAdmin}
          required
          className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring read-only:bg-muted read-only:text-muted-foreground"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          URL slug
          <span className="ml-2 text-xs font-normal text-muted-foreground">(set at signup, read-only)</span>
        </label>
        <input
          type="text"
          value={slug}
          readOnly
          disabled
          className="w-full border border-border bg-muted text-muted-foreground rounded-lg px-3 py-2 text-sm font-mono cursor-not-allowed"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Currency (per tenant)
          </label>
          <select
            value={currency}
            disabled={!isAdmin}
            onChange={(e) => {
              setCurrency(e.target.value);
              setSaved(false);
            }}
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm"
          >
            {Object.values(SUPPORTED_CURRENCIES).map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} · {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Country code (ISO-2)
          </label>
          <input
            type="text"
            maxLength={2}
            value={country}
            readOnly={!isAdmin}
            onChange={(e) => {
              setCountry(e.target.value.toUpperCase());
              setSaved(false);
            }}
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm uppercase"
          />
        </div>
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      {isAdmin && (
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="qk-btn-primary inline-flex items-center gap-2 h-9 px-4 rounded-lg text-xs font-semibold disabled:opacity-60"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}
    </form>
  );
}
