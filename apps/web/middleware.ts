import { type NextRequest, NextResponse } from "next/server";
import { Redis } from "@upstash/redis/cloudflare";

const DISABLE_REDIS = process.env["DISABLE_REDIS"] === "true";

// Edge-compatible Redis client (no Node.js APIs)
const nullRedis = {
  get: async <T>(_k: string): Promise<T | null> => null,
} as unknown as Redis;

const redis = DISABLE_REDIS
  ? nullRedis
  : new Redis({
      url: process.env["UPSTASH_REDIS_REST_URL"]!,
      token: process.env["UPSTASH_REDIS_REST_TOKEN"]!,
    });

const PLATFORM_DOMAIN = process.env["PLATFORM_DOMAIN"] ?? "localhost:3000";

// Paths that never need tenant context
const PUBLIC_PATHS = [
  "/api/auth",
  "/api/health",
  "/_next",
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
];

interface CachedTenant {
  id: string;
  slug: string;
  name: string;
  status: string;
  activeModules: string[];
}

export async function middleware(req: NextRequest) {
  const { pathname, hostname } = req.nextUrl;
  // For subdomain detection use the Host header — req.nextUrl.hostname always
  // resolves to the server's bind address (localhost) regardless of the Host header.
  const hostHeader = (req.headers.get("host") ?? hostname).split(":")[0]!;

  // Never trust tenant headers sent by the browser.
  const requestHeaders = new Headers(req.headers);
  for (const h of ["id", "slug", "slug-pending", "name", "status", "modules"]) {
    requestHeaders.delete(`x-tenant-${h}`);
  }
  const next = () => NextResponse.next({ request: { headers: requestHeaders } });

  // Skip middleware for public paths
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return next();
  }

  // Fast guard: if visiting /dashboard without any better-auth session cookie,
  // redirect immediately to /sign-in without waiting on DB/Redis.
  if (pathname.startsWith("/dashboard")) {
    const hasSessionCookie = req.cookies
      .getAll()
      .some((c) => c.name.includes("better-auth.session_token") && Boolean(c.value));
    if (!hasSessionCookie) {
      return NextResponse.redirect(new URL("/sign-in", req.url));
    }
  }

  // ── Resolve tenant ──────────────────────────────────────────────────────────

  let tenantSlug: string | null = null;

  // Check for custom domain forwarded by Cloudflare for SaaS
  const tenantDomain = req.headers.get("x-tenant-domain");
  if (tenantDomain) {
    try {
      const cached = await Promise.race<CachedTenant | null>([
        redis.get<CachedTenant>(`tenant:domain:${tenantDomain}`),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 250)),
      ]);
      if (cached) {
        return buildResponse(req, requestHeaders, cached, pathname);
      }
    } catch {
      // Redis unavailable — fall through
    }
    // Fall through to DB resolution — handled by server component or API route
    return next();
  }

  // Extract subdomain from hostname.
  // PLATFORM_DOMAIN is inlined at build time via next.config.mjs env: — works in Edge.
  // Dev:  PLATFORM_DOMAIN=localhost:3000  → platformBaseDomain="localhost"
  //       quickito-demo.localhost → slug "quickito-demo"  ✓
  //       localhost               → no subdomain → SaaS marketing  ✓
  // Prod: PLATFORM_DOMAIN=quickito.app   → platformBaseDomain="quickito.app"
  //       acme.quickito.app → slug "acme"  ✓
  //       quickito.app      → no subdomain → SaaS marketing  ✓
  const platformBaseDomain = PLATFORM_DOMAIN.split(":")[0]!;
  if (hostHeader === platformBaseDomain || hostHeader === "127.0.0.1") {
    // Bare root domain — no tenant subdomain. Allow ?tenant= param for local testing.
    tenantSlug =
      req.nextUrl.searchParams.get("tenant") ??
      req.headers.get("x-tenant-slug") ??
      // Single-company demo on a host without subdomains (e.g. *.vercel.app).
      (process.env["DEFAULT_TENANT"] || null);
  } else if (hostHeader.endsWith(`.${platformBaseDomain}`)) {
    tenantSlug = hostHeader.slice(0, -(platformBaseDomain.length + 1));
  }

  if (!tenantSlug) {
    // No tenant context — serve the SaaS marketing page.
    // The marketing page lives at /_marketing to avoid conflicting with the
    // tenant landing page at /. Rewrite transparently so the URL stays clean.
    if (pathname === "/") {
      return NextResponse.rewrite(new URL("/home", req.url), { request: { headers: requestHeaders } });
    }
    return next();
  }

  // ── Look up tenant in cache (bounded to 400ms so slow Redis never stalls page load) ──

  let cached: CachedTenant | null = null;
  if (!DISABLE_REDIS) {
    try {
      cached = await Promise.race<CachedTenant | null>([
        redis.get<CachedTenant>(`tenant:slug:${tenantSlug}`),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 250)),
      ]);
    } catch {
      // Redis unavailable — fall through to server-side resolution
    }
  }
  if (cached) {
    return buildResponse(req, requestHeaders, cached, pathname);
  }

  // Cache miss — pass tenant slug as header for server components to resolve
  requestHeaders.set("x-tenant-slug-pending", tenantSlug);
  return next();
}

function buildResponse(
  req: NextRequest,
  requestHeaders: Headers,
  tenant: CachedTenant,
  pathname: string
): NextResponse {
  // Block suspended/cancelled tenants from dashboard routes
  if (
    (tenant.status === "suspended" || tenant.status === "cancelled") &&
    pathname.startsWith("/dashboard")
  ) {
    return NextResponse.redirect(new URL("/suspended", req.url));
  }

  requestHeaders.set("x-tenant-id", tenant.id);
  requestHeaders.set("x-tenant-slug", tenant.slug);
  requestHeaders.set("x-tenant-name", encodeURIComponent(tenant.name));
  requestHeaders.set("x-tenant-status", tenant.status);
  requestHeaders.set("x-tenant-modules", tenant.activeModules.join(","));
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};

