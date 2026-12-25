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

  const sessionResult = await requireSession().catch(() => null);
  if (!sessionResult) {
    redirect("/sign-in");
  }

  if (tenant.status === "suspended" || tenant.status === "cancelled") {
    redirect("/suspended");
  }

  const [allManifests, branding] = await Promise.all([
    getRegisteredModules(),
    getBranding(tenant.id),
  ]);

  const activeManifests = (allManifests as ModuleManifest[]).filter((m) =>
    tenant.activeModules.includes(m.id)
  );

  const { eduUser, qkUser, tenantUser } = sessionResult;

  // Nav gating is vertical-owned — the active-vertical shim decides which module
  // nav items this user sees + which are read-only. The skeleton stays agnostic.
  const allNav = activeManifests.flatMap((m) => m.navItems ?? []);
  const { navItems, readOnlyModules } = filterNavItems(allNav, { tenantUser, eduUser, qkUser });

  const cookieStore = await cookies();
  const defaultCollapsed = cookieStore.get("sidebar_collapsed")?.value === "true";

  return (
    <>
      <BrandingStyle branding={branding} />
      <TelemetryProvider />
      <Providers>
        <MobileNavProvider>
          <AIPanelProvider>
            <div className="flex flex-col h-screen bg-background overflow-hidden">
              <BrandBar
                navItems={navItems}
                userName={tenantUser.name}
                userEmail={tenantUser.email}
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
                <main className="flex-1 overflow-auto p-4 md:p-6 min-w-0">
                  {children}
                </main>
                <AIPanelDock />
              </div>
            </div>
          </AIPanelProvider>
        </MobileNavProvider>
      </Providers>
    </>
  );
}

