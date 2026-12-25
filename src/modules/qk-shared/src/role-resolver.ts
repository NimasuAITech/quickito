import { withTenant } from "@nimasu/qk-db";
import { qkRoleAssignments } from "@nimasu/qk-db";
import { eq, and } from "drizzle-orm";
import type { QkRole, TenantUser, QkUser } from "@nimasu/types";

export async function getQkRoles(tenantId: string, userId: string): Promise<QkRole[]> {
  try {
    const rows = await withTenant(tenantId, async (tx) => {
      return tx.query.qkRoleAssignments.findMany({
        where: and(
          eq(qkRoleAssignments.tenantId, tenantId),
          eq(qkRoleAssignments.userId, userId)
        ),
      });
    });

    return rows.map((r) => r.qkRole as QkRole);
  } catch (err) {
    // The qk_* tables only exist in the quickito schema. When this runs in a
    // non-quickito vertical (e.g. VERTICAL_SCHEMA=learnity), the relation is
    // absent — treat that as "no quickito roles" rather than failing the session.
    if (err instanceof Error && /does not exist/i.test(err.message)) {
      return [];
    }
    throw err;
  }
}

export async function toQkUser(tenantUser: TenantUser, tenantId: string): Promise<QkUser> {
  const qkRoles = await getQkRoles(tenantId, tenantUser.id);
  return { ...tenantUser, qkRoles };
}

export async function assignQkRole(
  tenantId: string,
  userId: string,
  qkRole: QkRole,
  grantedBy: string
): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    await tx.insert(qkRoleAssignments)
      .values({ tenantId, userId, qkRole, grantedBy })
      .onConflictDoNothing();
  });
}

export async function revokeQkRole(
  tenantId: string,
  userId: string,
  qkRole: QkRole
): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    await tx.delete(qkRoleAssignments).where(
      and(
        eq(qkRoleAssignments.tenantId, tenantId),
        eq(qkRoleAssignments.userId, userId),
        eq(qkRoleAssignments.qkRole, qkRole)
      )
    );
  });
}

