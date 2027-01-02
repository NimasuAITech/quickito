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
    <div className="max-w-3xl">
      <h2 className="text-lg font-medium text-foreground mb-1">
        Branding &amp; Appearance
      </h2>
      <p className="text-xs text-muted-foreground mb-6">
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
