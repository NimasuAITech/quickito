import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { GeneralSettingsForm } from "./general-settings-form";

export default async function GeneralSettingsPage() {
  const [tenant, session] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  const isAdmin =
    session.tenantUser.tenantRole === "owner" ||
    session.tenantUser.tenantRole === "admin";

  const meta = (tenant.metadata ?? {}) as Record<string, unknown>;
  const currency = typeof meta.currency === "string" ? meta.currency : "INR";
  const country = typeof meta.country === "string" ? meta.country : "IN";

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-medium text-foreground mb-6">General</h2>
      <GeneralSettingsForm
        initialName={tenant.name}
        slug={tenant.slug}
        initialCurrency={currency}
        initialCountry={country}
        isAdmin={isAdmin}
      />
    </div>
  );
}
