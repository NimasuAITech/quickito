import { awaitingApproval } from "./approval";
import { headers } from "next/headers";
import { auth } from "@nimasu/auth/server";
import { db } from "@/lib/active-db";
import { memberships } from "@/lib/active-db";
import { eq, and } from "drizzle-orm";
import { resolveVerticalUsers } from "./active-vertical";
import { requireTenantContext } from "./tenant";
import type { TenantUser, QkUser } from "@nimasu/types";

export async function requireSession(): Promise<{
  session: Awaited<ReturnType<typeof auth.api.getSession>>;
  tenantUser: TenantUser;
  qkUser: QkUser;
}> {
  const h = await headers();
  const [tenant, session] = await Promise.all([
    requireTenantContext(),
    auth.api.getSession({ headers: h }),
  ]);

  if (!session?.user) {
    throw new Error("Unauthorized");
  }

  const [membership] = await db
    .select()
    .from(memberships)
    .where(
      and(
        eq(memberships.tenantId, tenant.id),
        eq(memberships.userId, session.user.id)
      )
    )
    .limit(1);

  if (!membership) {
    throw new Error("Forbidden: not a member of this tenant");
  }

  if (await awaitingApproval(tenant.id)) {
    throw new Error("Forbidden: trial awaiting approval");
  }

  const tenantUser: TenantUser = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    avatarUrl: (session.user as Record<string, unknown>).avatarUrl as string | null ?? null,
    tenantRole: membership.role as TenantUser["tenantRole"],
  };

  const { qkUser } = await resolveVerticalUsers(tenantUser, tenant.id);

  return { session, tenantUser, qkUser };
}

