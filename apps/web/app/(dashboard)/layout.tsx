import { awaitingApproval } from "@/lib/approval";
import type { ModuleManifest } from "@nimasu/types";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { filterNavItems } from "@/lib/active-vertical";
import { requireTenantContext } from "../../lib/tenant";
import { requireSession } from "../../lib/session";
import { DashboardSidebar } from "../../components/dashboard/sidebar";
import { BrandBar } from "../../components/dashboard/brand-bar";
import { getRegisteredModules } from "@nimasu/core-registry";
import { getBranding } from "@nimasu/platform-branding";
import { getTenantBillingSummary } from "@/lib/trial-billing";
import { timelineEnabled } from "@/lib/timeline";
import { TimelineProvider, AiGatewayProvider } from "@nimasu/qk-shared/ui-kit";
import { getCompanyProfile } from "@nimasu/qk-shared";
import { withTenant, qkWarehouses } from "@nimasu/qk-db";
import { getSignedUrl } from "@nimasu/platform-file-service";
import { formatCurrency } from "@/lib/currency";
import { db, verifications } from "@nimasu/db-core";
import { asc, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { BrandingStyle } from "../../components/BrandingStyle";
import { TelemetryProvider } from "../../components/TelemetryProvider";
import { Providers } from "../../components/Providers";
import { MobileNavProvider } from "../../components/dashboard/mobile-nav-context";
import { AIPanelProvider, AIPanelDock } from "../../components/dashboard/ai-panel-context";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const tenant = await requireTenantContext().catch(() => null);

  if (!tenant) {
    redirect("/sign-in");
  }

  if (await awaitingApproval(tenant.id)) {
    redirect("/pending");
  }

  const sessionResult = await requireSession().catch(() => null);
  if (!sessionResult) {
    redirect("/sign-in");
  }

  if (tenant.status === "suspended" || tenant.status === "cancelled") {
    redirect("/suspended");
  }

  const [allManifests, branding, billingSummary, showTimelines, companyProfile, defaultWarehouse] = await Promise.all([
    getRegisteredModules(),
    getBranding(tenant.id),
    getTenantBillingSummary(tenant.id).catch(() => null),
    timelineEnabled(tenant.id, tenant.slug).catch(() => false),
    getCompanyProfile(tenant.id).catch(() => undefined),
    withTenant(tenant.id, (tx) =>
      tx
        .select({ name: qkWarehouses.name, location: qkWarehouses.location })
        .from(qkWarehouses)
        .where(eq(qkWarehouses.tenantId, tenant.id))
        .orderBy(desc(qkWarehouses.isDefault), asc(qkWarehouses.name))
        .limit(1)
    ).then((rows) => rows[0] ?? null).catch(() => null),
  ]);

  const logoUrl = companyProfile?.logoFileId
    ? await getSignedUrl(companyProfile.logoFileId, tenant.id).catch(() => null)
    : null;

  const activeManifests = (allManifests as ModuleManifest[]).filter((m) =>
    tenant.activeModules.includes(m.id)
  );

  const { qkUser, tenantUser } = sessionResult;

  // Enforce password change on first login for admin-created accounts
  const forcePwRow = await db.query.verifications.findFirst({
    where: eq(verifications.identifier, `force_pw_change:${tenantUser.id}`),
  });
  if (forcePwRow) {
    redirect("/reset-password?required=1");
  }

  // Nav gating is vertical-owned — the active-vertical shim decides which module
  // nav items this user sees + which are read-only. The skeleton stays agnostic.
  const allNav = activeManifests.flatMap((m) => m.navItems ?? []);
  const { navItems, readOnlyModules } = filterNavItems(allNav, { tenantUser, qkUser });

  const cookieStore = await cookies();
  const defaultCollapsed = cookieStore.get("sidebar_collapsed")?.value === "true";

  const aiEnabled = tenant.activeModules.includes("ai-gateway");

  return (
    <>
      <BrandingStyle branding={branding} />
      <TelemetryProvider />
      <Providers>
        <MobileNavProvider>
          <AiGatewayProvider enabled={aiEnabled}>
          <TimelineProvider enabled={showTimelines}>
          <AIPanelProvider>
            <div className="qk-app-canvas flex flex-col h-screen overflow-hidden">
              <BrandBar
                navItems={navItems}
                userName={tenantUser.name}
                userEmail={tenantUser.email}
                tenantName={tenant.name}
                logoUrl={logoUrl}
                defaultWarehouseName={defaultWarehouse?.name ?? null}
                defaultWarehouseLocation={defaultWarehouse?.location ?? null}
                supportEnabled={tenant.activeModules.includes("support")}
              />
              <div className="flex flex-1 min-h-0 overflow-hidden">
                <DashboardSidebar
                  tenantName={tenant.name}
                  tenantSlug={tenant.slug}
                  navItems={navItems}
                  tenantRole={tenantUser.tenantRole}
                  readOnlyModules={readOnlyModules}
                  defaultCollapsed={defaultCollapsed}
                />
                <main className="flex-1 overflow-auto px-4 py-5 md:px-6 md:py-5 min-w-0">
                  {billingSummary && billingSummary.status === "trial" && (
                    <div
                      className={`mb-4 rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                        billingSummary.isTrialExpired
                          ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200"
                          : "border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
                      }`}
                    >
                      <span>
                        {billingSummary.isTrialExpired ? (
                          <strong>Your 14-day free trial has expired.</strong>
                        ) : (
                          <>
                            <strong>14-day Free Trial</strong> · {billingSummary.trialDaysLeft} day
                            {billingSummary.trialDaysLeft === 1 ? "" : "s"} remaining
                          </>
                        )}{" "}
                        ·{" "}
                        {billingSummary.planPriceLocal != null ? (
                          <>
                            Plan: <strong>{billingSummary.planName}</strong> (
                            <strong>{formatCurrency(billingSummary.planPriceLocal, billingSummary.currency)}/mo</strong>
                            {" "}— discount applied, fixed plan rate applies)
                          </>
                        ) : (
                          <>
                            Estimated post-trial plan:{" "}
                            <strong>{formatCurrency(billingSummary.monthlyTotalLocal, billingSummary.currency)}/mo</strong>
                          </>
                        )}
                      </span>
                      <Link
                        href="/dashboard/settings/billing"
                        className="font-bold underline underline-offset-2 hover:opacity-80"
                      >
                        View billing &amp; modules →
                      </Link>
                    </div>
                  )}
                  {children}
                </main>
                <AIPanelDock />
              </div>
            </div>
          </AIPanelProvider>
          </TimelineProvider>
          </AiGatewayProvider>
        </MobileNavProvider>
      </Providers>
    </>
  );
}

