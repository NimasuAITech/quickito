import { redirect } from "next/navigation";
import { getTenantContext } from "@/lib/tenant";
import { getLandingConfig } from "@nimasu/platform-landing-page";
import { getBranding } from "@nimasu/platform-branding";
import { TenantLandingView } from "./tenant-landing-view";

export default async function TenantLandingPage() {
  const tenant = await getTenantContext();

  if (!tenant || !tenant.activeModules.includes("landing-page")) {
    redirect("/sign-in");
  }

  const [config, branding] = await Promise.all([
    getLandingConfig(tenant.id),
    getBranding(tenant.id),
  ]);

  if (!config?.published) {
    redirect("/sign-in");
  }

  return <TenantLandingView tenant={tenant} config={config} branding={branding} />;
}

