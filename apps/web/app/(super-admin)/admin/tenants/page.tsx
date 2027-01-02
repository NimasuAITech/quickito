import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/platform-admin";
import { db, tenants } from "@nimasu/db-core";
import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import { getTenantBillingSummary, listModulePricing } from "@/lib/trial-billing";
import { TenantsClient, type AdminTenantRow } from "./tenants-client";

export const metadata: Metadata = { title: "Super Admin — Tenants" };

export default async function SuperAdminTenantsPage() {
  await requirePlatformAdmin().catch(() => notFound());
  const [allTenants, allModules] = await Promise.all([
    db.query.tenants.findMany({ orderBy: [desc(tenants.createdAt)], limit: 100 }),
    listModulePricing(),
  ]);

  const summaries = await Promise.all(allTenants.map((t) => getTenantBillingSummary(t.id)));
  const rows: AdminTenantRow[] = allTenants.map((t, i) => {
    const s = summaries[i];
    return {
      id: t.id,
      name: t.name,
      slug: t.slug,
      status: t.status,
      trialDaysLeft: s?.trialDaysLeft ?? 14,
      isTrialExpired: s?.isTrialExpired ?? false,
      country: s?.country ?? "IN",
      currency: s?.currency ?? "INR",
      activeModuleIds: s?.activeModuleIds ?? [],
      monthlyTotalLocal: s?.monthlyTotalLocal ?? 0,
      createdAt: t.createdAt.toISOString(),
    };
  });

  return (
    <TenantsClient
      initialTenants={rows}
      allModules={allModules.map((m) => ({ moduleId: m.moduleId, name: m.name }))}
    />
  );
}
