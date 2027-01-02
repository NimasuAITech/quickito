import { requireTenantContext, getTenantMetadata } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { withTenant, qkWarehouses } from "@nimasu/qk-db";
import { asc, desc, eq } from "drizzle-orm";
import { GeneralSettingsForm } from "./general-settings-form";
import { WarehousesSettings } from "./warehouses-settings";

export default async function GeneralSettingsPage() {
  const [tenant, session] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  const isAdmin =
    session.tenantUser.tenantRole === "owner" ||
    session.tenantUser.tenantRole === "admin";

  const meta = await getTenantMetadata(tenant.id);
  const currency = typeof meta.currency === "string" ? meta.currency : "INR";
  const country = typeof meta.country === "string" ? meta.country : "IN";

  const warehouses = await withTenant(tenant.id, (tx) =>
    tx
      .select({
        id: qkWarehouses.id,
        code: qkWarehouses.code,
        name: qkWarehouses.name,
        location: qkWarehouses.location,
        isDefault: qkWarehouses.isDefault,
      })
      .from(qkWarehouses)
      .where(eq(qkWarehouses.tenantId, tenant.id))
      .orderBy(desc(qkWarehouses.isDefault), asc(qkWarehouses.name))
  );

  return (
    <div className="max-w-3xl">
      <h2 className="text-lg font-medium text-foreground mb-6">General</h2>
      <GeneralSettingsForm
        initialName={tenant.name}
        slug={tenant.slug}
        initialCurrency={currency}
        initialCountry={country}
        isAdmin={isAdmin}
      />
      <WarehousesSettings initialWarehouses={warehouses} isAdmin={isAdmin} />
    </div>
  );
}
