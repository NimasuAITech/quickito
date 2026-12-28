import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/core-rbac";
import { withTenant, db, memberships } from "@nimasu/db-core";
import { eq, and, count } from "drizzle-orm";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

const VALID_ROLES = ["owner", "admin", "member"] as const;
type MembershipRole = (typeof VALID_ROLES)[number];

export const PATCH = withApiGuard(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id: membershipId } = await params;
  const [tenant, { tenantUser }] = await Promise.all([requireTenantContext(), requireSession()]);

  if (!can(tenantUser, "member:update-role")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as { role?: string };
  const newRole = body.role as MembershipRole | undefined;
  if (!newRole || !VALID_ROLES.includes(newRole)) {
    return NextResponse.json({ error: "role must be one of: owner, admin, member" }, { status: 400 });
  }

  // Fetch target membership — verify it belongs to this tenant
  const [target] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.id, membershipId), eq(memberships.tenantId, tenant.id)))
    .limit(1);

  if (!target) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Prevent self-role-change
  if (target.userId === tenantUser.id) {
    return NextResponse.json({ error: "You cannot change your own role" }, { status: 400 });
  }

  // Prevent removing the last owner
  if (target.role === "owner" && newRole !== "owner") {
    const [{ value: ownerCount } = { value: 0 }] = await db
      .select({ value: count() })
      .from(memberships)
      .where(and(eq(memberships.tenantId, tenant.id), eq(memberships.role, "owner")));
    if ((ownerCount ?? 0) <= 1) {
      return NextResponse.json({ error: "Cannot demote the last owner" }, { status: 400 });
    }
  }

  await withTenant(tenant.id, async (tx) => {
    await tx
      .update(memberships)
      .set({ role: newRole })
      .where(and(eq(memberships.id, membershipId), eq(memberships.tenantId, tenant.id)));
  });

  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: tenantUser.id,
    action: "member:role_changed",
    moduleId: "platform",
    resourceType: "membership",
    resourceId: membershipId,
    metadata: { from: target.role, to: newRole },
  });

  return NextResponse.json({ data: { id: membershipId, role: newRole } });
});

