import { headers } from "next/headers";
import { auth } from "@nimasu/auth/server";

/**
 * Platform admins are listed by user ID in PLATFORM_ADMIN_USER_IDS (comma-separated).
 * IDs rather than emails, because signup doesn't verify email ownership. Unset = nobody.
 */
export async function requirePlatformAdmin(): Promise<void> {
  const h = await headers();
  const session = await auth.api.getSession({ headers: h, query: { disableCookieCache: true } });
  if (!session?.user) throw new Error("Unauthorized");
  const allowed = (process.env["PLATFORM_ADMIN_USER_IDS"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!allowed.includes(session.user.id)) throw new Error("Forbidden: platform admins only");
  // Tenant subdomains share the session cookie, so refuse calls made from another origin.
  const origin = h.get("origin");
  if (origin && new URL(origin).host !== h.get("host")) throw new Error("Forbidden: cross-origin request");
}
