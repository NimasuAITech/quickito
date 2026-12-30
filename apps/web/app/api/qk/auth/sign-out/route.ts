import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@nimasu/auth/server";
import { db, sessions } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import { env } from "@nimasu/config";

export async function POST(req: NextRequest) {
  const h = await headers();

  try {
    const session = await auth.api.getSession({ headers: h }).catch(() => null);
    await auth.api.signOut({ headers: h }).catch(() => {});
    if (session?.session?.id) {
      await db.delete(sessions).where(eq(sessions.id, session.session.id)).catch(() => {});
    }
  } catch {
    // Always proceed to expire cookies on the client
  }

  const res = NextResponse.json({ ok: true });
  const baseDomain = (env.PLATFORM_DOMAIN ?? "localhost:3000").split(":")[0] ?? "localhost";
  const supportsCrossSubdomain = baseDomain.includes(".");

  for (const [name] of req.cookies.getAll().map((c) => [c.name] as const)) {
    if (name.includes("better-auth")) {
      res.cookies.set(name, "", { path: "/", maxAge: 0 });
      if (supportsCrossSubdomain) {
        res.cookies.set(name, "", { path: "/", domain: `.${baseDomain}`, maxAge: 0 });
      }
    }
  }

  // Fallback explicit cookie names in case they were HttpOnly on a parent domain
  for (const cookieName of [
    "better-auth.session_token",
    "__Secure-better-auth.session_token",
    "better-auth.session_data",
    "__Secure-better-auth.session_data",
  ]) {
    res.cookies.set(cookieName, "", { path: "/", maxAge: 0 });
    if (supportsCrossSubdomain) {
      res.cookies.set(cookieName, "", { path: "/", domain: `.${baseDomain}`, maxAge: 0 });
    }
  }

  return res;
}
