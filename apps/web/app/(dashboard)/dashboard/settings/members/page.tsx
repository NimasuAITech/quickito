import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { withTenant, users, memberships } from "@nimasu/db-core";
import { eq, desc } from "drizzle-orm";
import { MembersClient } from "./members-client";

export default async function MembersPage() {
  const [tenant, session] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  const rows = await withTenant(tenant.id, async (tx) => {
    return tx
      .selectDistinctOn([memberships.userId], {
        membershipId: memberships.id,
        role: memberships.role,
        joinedAt: memberships.joinedAt,
        userId: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(memberships.tenantId, tenant.id))
      .orderBy(memberships.userId, desc(memberships.joinedAt));
  });

  const isAdmin =
    session.tenantUser.tenantRole === "owner" ||
    session.tenantUser.tenantRole === "admin";

  return (
    <MembersClient
      initialRows={rows.map((r) => ({
        ...r,
        joinedAt: r.joinedAt ? r.joinedAt.toISOString() : null,
      }))}
      isAdmin={isAdmin}
      currentUserId={session.tenantUser.id}
      currentUserRole={session.tenantUser.tenantRole}
    />
  );
}

