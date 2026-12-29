import { unstable_noStore as noStore } from "next/cache";
import { db, tenants, moduleRegistry, tenantModules, subscriptions, plans } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import { DEFAULT_MODULE_PRICES_USD, convertFromUsd } from "./currency";

export const TRIAL_DAYS = 14;

export interface ModulePricingItem {
  moduleId: string;
  name: string;
  category: string;
  isCore: boolean;
  priceMonthlyUsd: number;
  currencyOverrides: Record<string, number>;
}

export interface TenantBillingSummary {
  tenantId: string;
  status: string;
  trialEndsAt: Date | null;
  trialDaysLeft: number;
  isTrialExpired: boolean;
  country: string;
  currency: string;
  planName: string | null;
  planPriceLocal: number | null;
  effectiveMonthlyLocal: number;
  activeModuleIds: string[];
  lineItems: {
    moduleId: string;
    name: string;
    priceUsd: number;
    priceLocal: number;
  }[];
  monthlyTotalLocal: number;
  monthlyTotalUsd: number;
  hasActiveSubscription: boolean;
}

export async function listModulePricing(): Promise<ModulePricingItem[]> {
  noStore();
  const rows = await db.select().from(moduleRegistry);
  return rows.map((r) => {
    const manifest = (r.manifest ?? {}) as Record<string, any>;
    const pricing = (manifest.pricing ?? {}) as {
      priceMonthlyUsd?: number;
      currencyOverrides?: Record<string, number>;
    };
    const defaultUsd = DEFAULT_MODULE_PRICES_USD[r.moduleId] ?? 0;
    return {
      moduleId: r.moduleId,
      name: String(manifest.name ?? r.moduleId),
      category: String(manifest.category ?? "vertical"),
      isCore: r.isCore === "true",
      priceMonthlyUsd:
        typeof pricing.priceMonthlyUsd === "number" ? pricing.priceMonthlyUsd : defaultUsd,
      currencyOverrides: pricing.currencyOverrides ?? {},
    };
  });
}

export async function getTenantBillingSummary(tenantId: string): Promise<TenantBillingSummary | null> {
  noStore();
  const [tenant, installed, pricing, sub] = await Promise.all([
    db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
    db.select().from(tenantModules).where(eq(tenantModules.tenantId, tenantId)),
    listModulePricing(),
    db.query.subscriptions.findFirst({ where: eq(subscriptions.tenantId, tenantId) }),
  ]);
  if (!tenant) return null;

  const meta = (tenant.metadata ?? {}) as Record<string, unknown>;
  const country = typeof meta.country === "string" ? meta.country : "IN";
  const currency = typeof meta.currency === "string" ? meta.currency : "INR";

  const defaultTrialEnd = new Date(new Date(tenant.createdAt).getTime() + TRIAL_DAYS * 86_400_000);
  const trialEndsAt = tenant.trialEndsAt ? new Date(tenant.trialEndsAt) : defaultTrialEnd;
  const msLeft = trialEndsAt.getTime() - Date.now();
  const trialDaysLeft = Math.max(0, Math.ceil(msLeft / 86_400_000));
  const hasActiveSubscription = tenant.status === "active" || sub?.status === "active";
  const isTrialExpired = tenant.status === "trial" && !hasActiveSubscription && msLeft <= 0;

  const activeModuleIds = installed
    .filter((m) => m.status === "active")
    .map((m) => m.moduleId);

  const pricingMap = new Map(pricing.map((p) => [p.moduleId, p]));
  const lineItems = activeModuleIds.map((moduleId) => {
    const p = pricingMap.get(moduleId);
    const priceUsd = p?.priceMonthlyUsd ?? DEFAULT_MODULE_PRICES_USD[moduleId] ?? 0;
    const override = p?.currencyOverrides?.[currency];
    const priceLocal =
      typeof override === "number" ? override : convertFromUsd(priceUsd, currency);
    return {
      moduleId,
      name: p?.name ?? moduleId,
      priceUsd,
      priceLocal,
    };
  });

  const monthlyTotalUsd = Math.round(lineItems.reduce((s, l) => s + l.priceUsd, 0) * 100) / 100;
  const monthlyTotalLocal = Math.round(lineItems.reduce((s, l) => s + l.priceLocal, 0) * 100) / 100;

  const planId = tenant.planId ?? sub?.planId ?? null;
  const planRow = planId ? await db.query.plans.findFirst({ where: eq(plans.id, planId) }) : null;
  const planName = planRow?.name ?? null;
  let planPriceLocal: number | null = null;
  if (planRow?.priceMonthly != null) {
    const inrAmount = Number(planRow.priceMonthly);
    if (Number.isFinite(inrAmount)) {
      planPriceLocal =
        currency === "INR"
          ? inrAmount
          : convertFromUsd(inrAmount / 84, currency);
    }
  }
  const effectiveMonthlyLocal = planPriceLocal ?? monthlyTotalLocal;

  return {
    tenantId: tenant.id,
    status: tenant.status,
    trialEndsAt,
    trialDaysLeft,
    isTrialExpired,
    country,
    currency,
    planName,
    planPriceLocal,
    effectiveMonthlyLocal,
    activeModuleIds,
    lineItems,
    monthlyTotalLocal,
    monthlyTotalUsd,
    hasActiveSubscription,
  };
}
