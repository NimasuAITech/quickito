import { HomeInsights } from "@/components/HomeInsights";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { DashboardHome } from "@nimasu/qk-shared/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { tenantUser, qkUser } = await requireSession();
  return <DashboardHome tenant={tenant} tenantUser={tenantUser} insights={<HomeInsights tenantId={tenant.id} user={qkUser} />} />;
}

