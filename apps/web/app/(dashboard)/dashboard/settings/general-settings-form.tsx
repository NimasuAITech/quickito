"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check } from "lucide-react";

export function GeneralSettingsForm({
  initialName,
  slug,
  isAdmin,
}: {
  initialName: string;
  slug: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [slugValue, setSlugValue] = useState(slug);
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
        body: JSON.stringify({ name: name.trim(), slug: slugValue.trim() }),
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
    <form onSubmit={handleSubmit} className="space-y-6">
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
          {!isAdmin && (
            <span className="ml-2 text-xs text-muted-foreground">(admin only)</span>
          )}
        </label>
        <div className="flex items-center border border-[#b8cac2] dark:border-border rounded-lg overflow-hidden">
          <span className="px-3 py-2 bg-muted text-muted-foreground text-sm border-r border-border">
            platform.com/
          </span>
          <input
            type="text"
            value={slugValue}
            onChange={(e) => {
              setSlugValue(e.target.value);
              setSaved(false);
            }}
            readOnly={!isAdmin}
            className="flex-1 px-3 py-2 text-sm bg-background text-foreground focus:outline-none border-0 shadow-none"
          />
        </div>
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      {isAdmin && (
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="qk-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Saving…" : "Save changes"}
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          )}
        </div>
      )}
    </form>
  );
}
