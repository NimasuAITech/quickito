"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw } from "lucide-react";

const DEFAULT_PRIMARY = "#08775b";
const DEFAULT_ACCENT = "#0ca77d";
const DEFAULT_FONT = "Manrope";

interface BrandingFormProps {
  initialPrimaryColor: string;
  initialAccentColor: string;
  initialFontFamily: string;
  initialEmailFromName: string;
  isAdmin: boolean;
}

export function BrandingForm({
  initialPrimaryColor,
  initialAccentColor,
  initialFontFamily,
  initialEmailFromName,
  isAdmin,
}: BrandingFormProps) {
  const router = useRouter();
  const [primaryColor, setPrimaryColor] = useState(initialPrimaryColor || DEFAULT_PRIMARY);
  const [accentColor, setAccentColor] = useState(initialAccentColor || DEFAULT_ACCENT);
  const [fontFamily, setFontFamily] = useState(initialFontFamily || DEFAULT_FONT);
  const [emailFromName, setEmailFromName] = useState(initialEmailFromName || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/settings/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primaryColor,
          accentColor,
          fontFamily,
          emailFromName,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to save branding");
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError("Failed to save branding");
    } finally {
      setSaving(false);
    }
  }

  function handleResetDefaults() {
    setPrimaryColor(DEFAULT_PRIMARY);
    setAccentColor(DEFAULT_ACCENT);
    setFontFamily(DEFAULT_FONT);
    setSaved(false);
    setError(null);
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Primary Color
          </label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : DEFAULT_PRIMARY}
              onChange={(e) => {
                setPrimaryColor(e.target.value);
                setSaved(false);
              }}
              disabled={!isAdmin}
              className="h-9 w-16 rounded border border-[#b8cac2] dark:border-border cursor-pointer bg-white disabled:opacity-60"
            />
            <input
              type="text"
              value={primaryColor}
              onChange={(e) => {
                setPrimaryColor(e.target.value);
                setSaved(false);
              }}
              readOnly={!isAdmin}
              placeholder={DEFAULT_PRIMARY}
              maxLength={7}
              className="flex-1 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-card px-3 py-1.5 text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-ring read-only:bg-muted"
            />
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Controls primary buttons, active tabs, and highlights (default {DEFAULT_PRIMARY}).
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Accent Color
          </label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : DEFAULT_ACCENT}
              onChange={(e) => {
                setAccentColor(e.target.value);
                setSaved(false);
              }}
              disabled={!isAdmin}
              className="h-9 w-16 rounded border border-[#b8cac2] dark:border-border cursor-pointer bg-white disabled:opacity-60"
            />
            <input
              type="text"
              value={accentColor}
              onChange={(e) => {
                setAccentColor(e.target.value);
                setSaved(false);
              }}
              readOnly={!isAdmin}
              placeholder={DEFAULT_ACCENT}
              maxLength={7}
              className="flex-1 rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-card px-3 py-1.5 text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-ring read-only:bg-muted"
            />
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Controls badges, accents, and secondary highlights (default {DEFAULT_ACCENT}).
          </p>
        </div>
      </div>

      {/* Live Preview */}
      <div className="rounded-lg border border-border bg-muted/30 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="inline-flex h-8 px-3 items-center rounded-md text-xs font-semibold text-white shadow-sm"
            style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : DEFAULT_PRIMARY }}
          >
            Primary Action
          </span>
          <span
            className="inline-flex h-7 px-2.5 items-center rounded-full text-xs font-medium text-white"
            style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : DEFAULT_ACCENT }}
          >
            Accent Badge
          </span>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Quickito defaults
          </button>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Font Family
        </label>
        <select
          value={fontFamily}
          onChange={(e) => {
            setFontFamily(e.target.value);
            setSaved(false);
          }}
          disabled={!isAdmin}
          className="w-full rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
        >
          <option value="Manrope">Manrope (Quickito Default)</option>
          <option value="Inter">Inter</option>
          <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
          <option value="DM Sans">DM Sans</option>
          <option value="system-ui">System UI</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Email Sender Name
        </label>
        <input
          type="text"
          value={emailFromName}
          onChange={(e) => {
            setEmailFromName(e.target.value);
            setSaved(false);
          }}
          readOnly={!isAdmin}
          placeholder="Quickito Operations"
          className="w-full rounded-lg border border-[#b8cac2] dark:border-border bg-white dark:bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring read-only:bg-muted"
        />
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      {isAdmin && (
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              Branding saved
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="qk-btn-primary inline-flex items-center gap-2 h-9 px-4 rounded-lg text-xs font-semibold disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Branding
          </button>
        </div>
      )}
    </form>
  );
}
