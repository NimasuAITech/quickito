import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@nimasu/auth/server";
import { db, verifications } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest) => {
  const h = await headers();
  const session = await auth.api.getSession({ headers: h });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    currentPassword?: string;
    newPassword?: string;
  };
  const currentPassword = body.currentPassword ?? "";
  const newPassword = body.newPassword ?? "";

  if (!currentPassword || !newPassword) {
    return NextResponse.json(
      { error: "Current password and new password are required" },
      { status: 400 }
    );
  }
  if (newPassword.length < 8) {
    return NextResponse.json(
      { error: "New password must be at least 8 characters" },
      { status: 400 }
    );
  }
  if (currentPassword === newPassword) {
    return NextResponse.json(
      { error: "New password must be different from your temporary password" },
      { status: 400 }
    );
  }

  try {
    await auth.api.changePassword({
      body: {
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      },
      headers: h,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to change password";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  // Clear first-login password change requirement
  await db
    .delete(verifications)
    .where(eq(verifications.identifier, `force_pw_change:${session.user.id}`));

  return NextResponse.json({ ok: true });
});
