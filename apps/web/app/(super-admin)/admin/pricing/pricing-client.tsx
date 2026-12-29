"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check } from "lucide-react";
import type { ModulePricingItem } from "@/lib/trial-billing";
import { SUPPORTED_CURRENCIES, convertFromUsd, formatCurrency } from "@/lib/currency";

export function PricingClient({ initialItems }: { initialItems: ModulePricingItem[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [previewCurrency, setPreviewCurrency] = useState("INR");
  const [error, setError] = useState<string | null>(null);

  function updatePrice(moduleId: string, priceMonthlyUsd: number) {
    setItems((prev) =>
      prev.map((it) => (it.moduleId === moduleId ? { ...it, priceMonthlyUsd } : it))
    );
  }

  async function saveModule(item: ModulePricingItem) {
    setSavingId(item.moduleId);
    setSavedId(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/pricing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleId: item.moduleId,
          priceMonthlyUsd: item.priceMonthlyUsd,
          currencyOverrides: item.currencyOverrides,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to save");
      setSavedId(item.moduleId);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Per-Module Pricing</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Define monthly cost per module. Tenants on paid accounts are billed for each active module in their geographical currency.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold">
          Preview currency:
          <select
            value={previewCurrency}
            onChange={(e) => setPreviewCurrency(e.target.value)}
            className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs"
          >
            {Object.values(SUPPORTED_CURRENCIES).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Module</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Category</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Monthly Price (USD)</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Converted ({previewCurrency})</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {items.map((item) => {
              const converted = convertFromUsd(item.priceMonthlyUsd, previewCurrency);
              const isSaving = savingId === item.moduleId;
              const isSaved = savedId === item.moduleId;
              return (
                <tr key={item.moduleId} className="hover:bg-accent/30">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-foreground">{item.name}</p>
                    <p className="text-xs font-mono text-muted-foreground">{item.moduleId}</p>
                  </td>
                  <td className="px-4 py-3 text-xs capitalize text-muted-foreground">
                    {item.category}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center border border-border rounded-lg bg-background px-2 h-8">
                      <span className="text-xs text-muted-foreground mr-1">$</span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={item.priceMonthlyUsd}
                        onChange={(e) => updatePrice(item.moduleId, Number(e.target.value))}
                        className="w-20 text-right text-xs bg-transparent outline-none tabular-nums"
                      />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-foreground">
                    {formatCurrency(converted, previewCurrency)}/mo
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => saveModule(item)}
                      className="qk-btn-primary inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold disabled:opacity-60"
                    >
                      {isSaving ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : isSaved ? (
                        <Check className="h-3 w-3" />
                      ) : null}
                      {isSaved ? "Saved" : "Save"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
