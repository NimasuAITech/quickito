"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check, Eye, EyeOff } from "lucide-react";

export function AiSettingsForm({
  initialBaseUrl = "",
  initialModel = "",
  initialHasApiKey = false,
  initialApiKeyHint = "",
  isAdmin,
}: {
  initialBaseUrl?: string;
  initialModel?: string;
  initialHasApiKey?: boolean;
  initialApiKeyHint?: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [baseUrl, setBaseUrl] = useState(initialBaseUrl);
  const [model, setModel] = useState(initialModel);
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(initialHasApiKey);
  const [clearApiKey, setClearApiKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const trimmedKey = apiKey.trim();
      const res = await fetch("/api/qk/settings/ai", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: baseUrl.trim(),
          model: model.trim(),
          ...(trimmedKey ? { apiKey: trimmedKey } : {}),
          ...(clearApiKey ? { clearApiKey: true } : {}),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to save AI configuration");
        return;
      }
      if (trimmedKey) {
        setHasApiKey(true);
        setApiKey("");
        setClearApiKey(false);
      } else if (clearApiKey) {
        setHasApiKey(false);
        setClearApiKey(false);
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError("Failed to save AI configuration");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 space-y-5">
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Endpoint URL
        </label>
        <input
          type="url"
          value={baseUrl}
          onChange={(e) => {
            setBaseUrl(e.target.value);
            setSaved(false);
          }}
          readOnly={!isAdmin}
          placeholder="https://generativelanguage.googleapis.com/v1beta/openai"
          className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring read-only:bg-muted read-only:text-muted-foreground"
        />
        <p className="text-xs text-muted-foreground mt-1">
          OpenAI-compatible base URL. Leave blank to use the workspace gateway URL.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Model name
          </label>
          <input
            type="text"
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              setSaved(false);
            }}
            readOnly={!isAdmin}
            placeholder="e.g. gemini-3.5-flash-lite"
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring read-only:bg-muted read-only:text-muted-foreground"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-sm font-medium text-foreground">
              API key
            </label>
            {isAdmin && hasApiKey && !clearApiKey && (
              <button
                type="button"
                onClick={() => {
                  setClearApiKey(true);
                  setApiKey("");
                  setSaved(false);
                }}
                className="text-xs text-muted-foreground hover:text-destructive"
              >
                Clear key
              </button>
            )}
          </div>
          <div className="relative">
            <input
              type={showApiKey && isAdmin ? "text" : "password"}
              autoComplete="new-password"
              value={isAdmin ? apiKey : hasApiKey ? "••••••••••••" : ""}
              onChange={(e) => {
                setApiKey(e.target.value);
                setClearApiKey(false);
                setSaved(false);
              }}
              readOnly={!isAdmin}
              placeholder={
                clearApiKey
                  ? "Key will be cleared on save"
                  : hasApiKey
                    ? `Encrypted & stored (••••${initialApiKeyHint}) — enter to replace`
                    : "Enter API key"
              }
              className="w-full border border-border bg-background text-foreground rounded-lg pl-3 pr-10 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring read-only:bg-muted read-only:text-muted-foreground"
            />
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                aria-label={showApiKey ? "Hide API key" : "Show API key"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 rounded"
              >
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            )}
          </div>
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
            {saving ? "Saving…" : "Save AI settings"}
          </button>
        </div>
      )}
    </form>
  );
}
