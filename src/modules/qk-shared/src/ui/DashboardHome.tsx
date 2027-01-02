import type { TenantContext, TenantUser } from "@nimasu/types";
import { getSetupSummary } from "../dashboard";
import { QuickitoDashboard } from "./QuickitoDashboard";

// Server component: the skeleton dashboard route delegates here for quickito.
export async function DashboardHome({
  tenant,
  tenantUser,
  insights,
}: {
  tenant: TenantContext;
  tenantUser: TenantUser;
  insights?: React.ReactNode;
}) {
  const isAdmin = tenantUser.tenantRole === "owner" || tenantUser.tenantRole === "admin";
  const summary = await getSetupSummary(tenant.id);
  return <QuickitoDashboard tenant={tenant} userName={tenantUser.name} tenantRole={tenantUser.tenantRole} isAdmin={isAdmin} summary={summary} insights={insights} />;
}

