import { eq } from "drizzle-orm";
import { db, tenants } from "@nimasu/db-core";

/** New trials wait until the platform admin saves a status, or autoApproveAt passes. */
export async function awaitingApproval(tenantId: string): Promise<boolean> {
  const tenant = await db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) });
  const at = (tenant?.metadata as { autoApproveAt?: string | null } | null)?.autoApproveAt;
  return tenant?.status === "trial" && !!at && Date.parse(at) > Date.now();
}
