import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { getBranding } from "@nimasu/platform-branding";
import { BrandingForm } from "./branding-form";

export default async function BrandingSettingsPage() {
  const [tenant, { tenantUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);
  const branding = await getBranding(tenant.id);
  const isAdmin =
    tenantUser.tenantRole === "owner" || tenantUser.tenantRole === "admin";

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-xl font-bold text-foreground mb-1">
        Branding &amp; Appearance
      </h1>
      <p className="text-sm text-muted-foreground mb-6">
        Customize your organization&apos;s theme colors, typography, and email identity.
      </p>

      <BrandingForm
        initialPrimaryColor={branding?.primaryColor ?? "#08775b"}
        initialAccentColor={branding?.accentColor ?? "#0ca77d"}
        initialFontFamily={branding?.fontFamily ?? "Manrope"}
        initialEmailFromName={branding?.emailFromName ?? ""}
        isAdmin={isAdmin}
      />
    </div>
  );
}
