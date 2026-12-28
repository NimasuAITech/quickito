import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/core-rbac";
import { withTenant, db, users, memberships } from "@nimasu/db-core";
import { eq, and } from "drizzle-orm";
import { auth } from "@nimasu/auth/server";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_INVITE_ROLES = ["admin", "member"] as const;
type InviteRole = (typeof VALID_INVITE_ROLES)[number];

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { tenantUser }] = await Promise.all([requireTenantContext(), requireSession()]);

  if (!can(tenantUser, "member:invite")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as { email?: string; name?: string; role?: string };
  const email = body.email?.trim().toLowerCase();
  const name = body.name?.trim();
  const role = (body.role ?? "member") as InviteRole;

  if (!email || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
  }
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (!VALID_INVITE_ROLES.includes(role)) {
    return NextResponse.json({ error: "role must be admin or member" }, { status: 400 });
  }

  // Look up existing user (users table is not tenant-scoped)
  const existingUser = await db.query.users.findFirst({ where: eq(users.email, email) });

  let userId: string;
  let isNewUser: boolean;

  if (existingUser) {
    userId = existingUser.id;
    isNewUser = false;

    // Check not already a member of this tenant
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
    // Create the user via better-auth so credentials are properly hashed
    const tempPassword = crypto.randomUUID();
    const signUp = await auth.api.signUpEmail({
      body: { email, password: tempPassword, name },
    });
    if (!signUp?.user?.id) {
      return NextResponse.json({ error: "Failed to create user account" }, { status: 500 });
    }
    userId = signUp.user.id;
  }

  const [newMembership] = await withTenant(tenant.id, async (tx) =>
    tx
      .insert(memberships)
      .values({
        tenantId: tenant.id,
        userId,
        role,
        invitedBy: tenantUser.id,
        invitedAt: new Date(),
        joinedAt: new Date(),
      })
      .returning({ id: memberships.id })
  );

  // TODO: send invite email via platform-notifications once member-invite template is wired up

  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: tenantUser.id,
    action: "member:invited",
    moduleId: "platform",
    resourceType: "membership",
    resourceId: newMembership?.id ?? "",
    metadata: { email, role, isNewUser },
  });

  return NextResponse.json({ data: { membershipId: newMembership?.id, userId, isNewUser } }, { status: 201 });
});

