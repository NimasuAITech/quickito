import { redirect } from "next/navigation";
import { getTenantContext } from "@/lib/tenant";
import { getLandingConfig } from "@nimasu/platform-landing-page";
import { getBranding } from "@nimasu/platform-branding";
import { db, tenants } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import type { StaticLandingConfig } from "@/app/api/v1/settings/landing/route";
import { TenantLandingView } from "./tenant-landing-view";

export default async function TenantLandingPage() {
  const tenant = await getTenantContext();

  if (!tenant || !tenant.activeModules.includes("landing-page")) {
    redirect("/sign-in");
  }

  const [config, branding, tenantRow] = await Promise.all([
    getLandingConfig(tenant.id),
    getBranding(tenant.id),
    db.query.tenants.findFirst({ where: eq(tenants.id, tenant.id) }),
  ]);

  if (!config?.published) {
    redirect("/sign-in");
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
