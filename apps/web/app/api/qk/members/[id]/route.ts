import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/core-rbac";
import { withTenant, db, memberships, users, verifications } from "@nimasu/db-core";
import { qkRoleAssignments } from "@nimasu/qk-db";
import { eq, and, count, ne } from "drizzle-orm";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";
import type { QkRole } from "@nimasu/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = ["owner", "admin", "member"] as const;
const VALID_QK_ROLES: QkRole[] = [
  "factory_admin",
  "production_manager",
  "sales",
  "purchase",
  "store_keeper",
  "quality_inspector",
  "operator",
];
type MembershipRole = (typeof VALID_ROLES)[number];

export const PATCH = withApiGuard(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id: membershipId } = await params;
  const [tenant, { tenantUser }] = await Promise.all([requireTenantContext(), requireSession()]);

  if (!can(tenantUser, "member:update-role")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    role?: string;
    name?: string;
    email?: string;
    qkRoles?: string[];
  };

  // Fetch target membership — verify it belongs to this tenant
  const [target] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.id, membershipId), eq(memberships.tenantId, tenant.id)))
    .limit(1);

  if (!target) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Validate role change if provided
  const newRole = body.role as MembershipRole | undefined;
  if (newRole !== undefined) {
    if (!VALID_ROLES.includes(newRole)) {
      return NextResponse.json({ error: "role must be one of: owner, admin, member" }, { status: 400 });
    }
    if (newRole !== target.role) {
      if (target.userId === tenantUser.id) {
        return NextResponse.json({ error: "You cannot change your own role" }, { status: 400 });
      }
      if (target.role === "owner" && tenantUser.tenantRole !== "owner") {
        return NextResponse.json({ error: "Only an owner can change another owner's role" }, { status: 403 });
      }
      if (target.role === "owner" && newRole !== "owner") {
        const [{ value: ownerCount } = { value: 0 }] = await db
          .select({ value: count() })
          .from(memberships)
          .where(and(eq(memberships.tenantId, tenant.id), eq(memberships.role, "owner")));
        if ((ownerCount ?? 0) <= 1) {
          return NextResponse.json({ error: "Cannot demote the last owner" }, { status: 400 });
        }
      }
    }
  }

  // Validate name / email updates if provided
  const nextName = body.name !== undefined ? body.name.trim() : undefined;
  const nextEmail = body.email !== undefined ? body.email.trim().toLowerCase() : undefined;
  if (nextName !== undefined && !nextName) {
    return NextResponse.json({ error: "Name cannot be empty" }, { status: 400 });
  }
  if (nextEmail !== undefined) {
    if (!EMAIL_RE.test(nextEmail)) {
      return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
    }
    const existingWithEmail = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, nextEmail), ne(users.id, target.userId)))
      .limit(1);
    if (existingWithEmail.length > 0) {
      return NextResponse.json({ error: "Another user already uses that email" }, { status: 409 });
    }
  }

  if (nextName !== undefined || nextEmail !== undefined) {
    await db
      .update(users)
      .set({
        ...(nextName !== undefined ? { name: nextName } : {}),
        ...(nextEmail !== undefined ? { email: nextEmail } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, target.userId));
  }

  await withTenant(tenant.id, async (tx) => {
    if (newRole !== undefined && newRole !== target.role) {
      await tx
        .update(memberships)
        .set({ role: newRole })
        .where(and(eq(memberships.id, membershipId), eq(memberships.tenantId, tenant.id)));
    }

    if (body.qkRoles !== undefined) {
      const validQk = body.qkRoles.filter((r): r is QkRole =>
        VALID_QK_ROLES.includes(r as QkRole)
      );
      await tx
        .delete(qkRoleAssignments)
        .where(
          and(
            eq(qkRoleAssignments.tenantId, tenant.id),
            eq(qkRoleAssignments.userId, target.userId)
          )
        );
      if (validQk.length > 0) {
        await tx
          .insert(qkRoleAssignments)
          .values(
            validQk.map((qkRole) => ({
              tenantId: tenant.id,
              userId: target.userId,
              qkRole,
              grantedBy: tenantUser.id,
            }))
          )
          .onConflictDoNothing();
      }
    }
  });

  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: tenantUser.id,
    action: "member:updated",
    moduleId: "platform",
    resourceType: "membership",
    resourceId: membershipId,
    metadata: {
      role: newRole ?? target.role,
      ...(nextName !== undefined ? { name: nextName } : {}),
      ...(nextEmail !== undefined ? { email: nextEmail } : {}),
      ...(body.qkRoles !== undefined ? { qkRoles: body.qkRoles } : {}),
    },
  });

  return NextResponse.json({
    data: {
      id: membershipId,
      role: newRole ?? target.role,
      name: nextName,
      email: nextEmail,
      qkRoles: body.qkRoles,
    },
  });
});

export const DELETE = withApiGuard(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id: membershipId } = await params;
  const [tenant, { tenantUser }] = await Promise.all([requireTenantContext(), requireSession()]);

  if (tenantUser.tenantRole !== "owner" && tenantUser.tenantRole !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [target] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.id, membershipId), eq(memberships.tenantId, tenant.id)))
    .limit(1);

  if (!target) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (target.userId === tenantUser.id) {
    return NextResponse.json({ error: "You cannot delete your own account" }, { status: 400 });
  }

  if (target.role === "owner" && tenantUser.tenantRole !== "owner") {
    return NextResponse.json({ error: "Only an owner can remove another owner" }, { status: 403 });
  }

  if (target.role === "owner") {
    const [{ value: ownerCount } = { value: 0 }] = await db
      .select({ value: count() })
      .from(memberships)
      .where(and(eq(memberships.tenantId, tenant.id), eq(memberships.role, "owner")));
    if ((ownerCount ?? 0) <= 1) {
      return NextResponse.json({ error: "Cannot delete the last owner" }, { status: 400 });
    }
  }

  await withTenant(tenant.id, async (tx) => {
    await tx
      .delete(qkRoleAssignments)
      .where(and(eq(qkRoleAssignments.tenantId, tenant.id), eq(qkRoleAssignments.userId, target.userId)));
    await tx
      .delete(memberships)
      .where(and(eq(memberships.id, membershipId), eq(memberships.tenantId, tenant.id)));
  });

  // If the user has no remaining memberships in any tenant, clean up their user record too
  const [{ value: remaining } = { value: 0 }] = await db
    .select({ value: count() })
    .from(memberships)
    .where(eq(memberships.userId, target.userId));

  if ((remaining ?? 0) === 0) {
    await db.delete(verifications).where(eq(verifications.identifier, `force_pw_change:${target.userId}`));
    await db.delete(users).where(eq(users.id, target.userId));
  }

  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: tenantUser.id,
    action: "member:removed",
    moduleId: "platform",
    resourceType: "membership",
    resourceId: membershipId,
    metadata: { removedUserId: target.userId, role: target.role },
  });

  return NextResponse.json({ ok: true });
});
