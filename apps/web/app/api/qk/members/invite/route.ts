import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/core-rbac";
import { withTenant, db, users, memberships, verifications } from "@nimasu/db-core";
import { qkRoleAssignments } from "@nimasu/qk-db";
import { eq, and } from "drizzle-orm";
import { auth } from "@nimasu/auth/server";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";
import type { QkRole } from "@nimasu/types";
import { randomBytes } from "node:crypto";

function generateTempPassword(): string {
  return randomBytes(9).toString("base64url");
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_INVITE_ROLES = ["admin", "member"] as const;
const VALID_QK_ROLES: QkRole[] = [
  "factory_admin",
  "production_manager",
  "sales",
  "purchase",
  "store_keeper",
  "quality_inspector",
  "operator",
];
type InviteRole = (typeof VALID_INVITE_ROLES)[number];

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { tenantUser }] = await Promise.all([requireTenantContext(), requireSession()]);

  if (!can(tenantUser, "member:invite")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    email?: string;
    name?: string;
    password?: string;
    role?: string;
    qkRoles?: string[];
  };
  const email = body.email?.trim().toLowerCase();
  const name = body.name?.trim();
  const password = body.password?.trim();
  const role = (body.role ?? "member") as InviteRole;
  const qkRoles = (body.qkRoles ?? []).filter((r): r is QkRole =>
    VALID_QK_ROLES.includes(r as QkRole)
  );

  if (!email || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
  }
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (password && password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  }
  if (!VALID_INVITE_ROLES.includes(role)) {
    return NextResponse.json({ error: "role must be admin or member" }, { status: 400 });
  }

  // Look up existing user (users table is not tenant-scoped)
  const existingUser = await db.query.users.findFirst({ where: eq(users.email, email) });

  let userId: string;
  let isNewUser: boolean;
  let temporaryPassword: string | null = null;

  if (existingUser) {
    userId = existingUser.id;
    isNewUser = false;

    const [existingMembership] = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.tenantId, tenant.id), eq(memberships.userId, userId)))
      .limit(1);

    if (existingMembership) {
      return NextResponse.json({ error: "User is already a member of this organisation" }, { status: 409 });
    }
  } else {
    isNewUser = true;
    temporaryPassword = password || generateTempPassword();
    const signUp = await auth.api.signUpEmail({
      body: { email, password: temporaryPassword, name },
    });
    if (!signUp?.user?.id) {
      return NextResponse.json({ error: "Failed to create user account" }, { status: 500 });
    }
    userId = signUp.user.id;

    // Require password change on first login
    await db.insert(verifications).values({
      id: randomBytes(16).toString("hex"),
      identifier: `force_pw_change:${userId}`,
      value: "1",
      expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    });
  }

  let newMembership: { id: string } | undefined;
  try {
    const [inserted] = await withTenant(tenant.id, async (tx) => {
      const m = await tx
        .insert(memberships)
        .values({
          tenantId: tenant.id,
          userId,
          role,
          invitedBy: tenantUser.id,
          invitedAt: new Date(),
          joinedAt: new Date(),
        })
        .returning({ id: memberships.id });

      if (qkRoles.length > 0) {
        await tx
          .insert(qkRoleAssignments)
          .values(
            qkRoles.map((qkRole) => ({
              tenantId: tenant.id,
              userId,
              qkRole,
              grantedBy: tenantUser.id,
            }))
          )
          .onConflictDoNothing();
      }

      return m;
    });
    newMembership = inserted;
  } catch (err) {
    if (isNewUser) {
      await db.delete(verifications).where(eq(verifications.identifier, `force_pw_change:${userId}`)).catch(() => {});
      await db.delete(users).where(eq(users.id, userId)).catch(() => {});
    }
    const cause = err instanceof Error ? err.message : "Failed to assign member to organisation";
    return NextResponse.json({ error: cause }, { status: 500 });
  }

  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: tenantUser.id,
    action: "member:invited",
    moduleId: "platform",
    resourceType: "membership",
    resourceId: newMembership?.id ?? "",
    metadata: { email, role, qkRoles, isNewUser },
  });

  return NextResponse.json(
    { data: { membershipId: newMembership?.id, userId, isNewUser, temporaryPassword } },
    { status: 201 }
  );
});
