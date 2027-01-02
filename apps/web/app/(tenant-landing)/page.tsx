import { redirect } from "next/navigation";
import { getTenantContext } from "@/lib/tenant";
import { getLandingConfig } from "@nimasu/platform-landing-page";
import { getBranding } from "@nimasu/platform-branding";
import { db, tenants } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import type { StaticLandingConfig } from "@/app/api/v1/settings/landing/route";
import { TenantLandingView } from "./tenant-landing-view";

export default async function TenantLandingPage({ searchParams }: { searchParams: Promise<{ landing?: string }> }) {
  // The header logo asks for a landing page, so never send it to sign-in (and on to the dashboard).
  const fallback = (await searchParams).landing ? "/home" : "/sign-in";
  const tenant = await getTenantContext();

  if (!tenant || !tenant.activeModules.includes("landing-page")) {
    redirect(fallback);
  }

  const [config, branding, tenantRow] = await Promise.all([
    getLandingConfig(tenant.id),
    getBranding(tenant.id),
    db.query.tenants.findFirst({ where: eq(tenants.id, tenant.id) }),
  ]);

  if (!config?.published) {
    redirect(fallback);
  }

  const meta = (tenantRow?.metadata ?? {}) as Record<string, unknown>;
  const staticLanding = meta.staticLanding as StaticLandingConfig | undefined;
  const entry = staticLanding?.entry || "index.html";

  if (staticLanding?.enabled && staticLanding.files?.[entry]) {
    return (
      <iframe
        title={`${tenant.name} Landing Page`}
        src={`/api/v1/landing-static?file=${encodeURIComponent(entry)}`}
        className="w-full h-screen border-0 block"
      />
    );
  }

  return <TenantLandingView tenant={tenant} config={config} branding={branding} />;
}
