"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check } from "lucide-react";
import { SUPPORTED_CURRENCIES, formatCurrency } from "@/lib/currency";

export interface AdminTenantRow {
  id: string;
  name: string;
  slug: string;
  status: string;
  trialDaysLeft: number;
  isTrialExpired: boolean;
  country: string;
  currency: string;
  activeModuleIds: string[];
  monthlyTotalLocal: number;
  createdAt: string;
}

export function TenantsClient({
  initialTenants,
  allModules,
}: {
  initialTenants: AdminTenantRow[];
  allModules: { moduleId: string; name: string }[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialTenants);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  function updateRow(id: string, patch: Partial<AdminTenantRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  async function saveTenant(row: AdminTenantRow) {
    setSavingId(row.id);
    setSavedId(null);
    try {
      const res = await fetch(`/api/admin/tenants/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: row.status,
          currency: row.currency,
          country: row.country,
          activeModules: row.activeModuleIds,
        }),
      });
      if (res.ok) {
        setSavedId(row.id);
        router.refresh();
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">All Tenants &amp; Subscriptions</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage 14-day trials, paid account status, geographical currency, and enabled modules per tenant.
        </p>
      </div>

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Tenant</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Status / Trial</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Country &amp; Currency</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Modules</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Monthly Bill</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Save</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((t) => {
              const isSaving = savingId === t.id;
              const isSaved = savedId === t.id;
              return (
                <tr key={t.id} className="align-top hover:bg-accent/20">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-foreground">{t.name}</p>
                    <p className="text-xs font-mono text-muted-foreground">{t.slug}</p>
                  </td>
                  <td className="px-4 py-3 space-y-1">
                    <select
                      value={t.status}
                      onChange={(e) => updateRow(t.id, { status: e.target.value })}
                      className="h-8 rounded-lg border border-border bg-background px-2 text-xs font-semibold"
                    >
                      <option value="trial">Trial</option>
                      <option value="active">Active (Paid)</option>
                      <option value="suspended">Suspended</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    {t.status === "trial" && (
                      <p className={`text-[11px] ${t.isTrialExpired ? "text-rose-600 font-semibold" : "text-muted-foreground"}`}>
                        {t.isTrialExpired ? "Trial expired" : `${t.trialDaysLeft}d left`}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={2}
                        value={t.country}
                        onChange={(e) => updateRow(t.id, { country: e.target.value.toUpperCase() })}
                        className="w-11 h-8 rounded-lg border border-border bg-background px-2 text-xs text-center uppercase"
                      />
                      <select
                        value={t.currency}
                        onChange={(e) => updateRow(t.id, { currency: e.target.value })}
                        className="h-8 rounded-lg border border-border bg-background px-2 text-xs"
                      >
                        {Object.values(SUPPORTED_CURRENCIES).map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1 max-w-xs">
                      {allModules.map((m) => {
                        const on = t.activeModuleIds.includes(m.moduleId);
                        return (
                          <button
                            key={m.moduleId}
                            type="button"
                            onClick={() =>
                              updateRow(t.id, {
                                activeModuleIds: on
                                  ? t.activeModuleIds.filter((x) => x !== m.moduleId)
                                  : [...t.activeModuleIds, m.moduleId],
                              })
                            }
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors ${
                              on
                                ? "bg-primary/15 border-primary/40 text-primary"
                                : "bg-background border-border text-muted-foreground"
                            }`}
                          >
                            {m.moduleId}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-foreground">
                    {formatCurrency(t.monthlyTotalLocal, t.currency)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => saveTenant(t)}
                      className="qk-btn-primary inline-flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-semibold disabled:opacity-60"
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
