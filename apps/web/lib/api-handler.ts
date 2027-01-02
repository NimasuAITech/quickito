import { type NextRequest, NextResponse } from "next/server";
import { Redis } from "@upstash/redis/cloudflare";
import { recordMetric } from "@nimasu/platform-metering";
import { runWithRequestContext } from "./request-context";

// Platform-governed default; override per-route by passing timeoutMs to withApiGuard.
export const API_TIMEOUT_MS = 15_000;

// ── Rate-limit client (no-op in dev when DISABLE_REDIS=true) ─────────────────

const DISABLE_REDIS = process.env["DISABLE_REDIS"] === "true";

const redis = DISABLE_REDIS
  ? null
  : new Redis({
      url: process.env["UPSTASH_REDIS_REST_URL"]!,
      token: process.env["UPSTASH_REDIS_REST_TOKEN"]!,
    });

// Fixed-window rate limit using INCR + EXPIRE: returns true if the request is allowed.
// Window: 60s, default 120 req/tenant/route.
async function checkRateLimit(
  tenantId: string,
  routeKey: string,
  maxPerMinute = 120
): Promise<boolean> {
  if (!redis) return true;
  const redisOp = async () => {
    const key = `rl:${tenantId}:${routeKey}:${Math.floor(Date.now() / 60_000)}`;
    const count = await redis!.incr(key);
    if (count === 1) await redis!.expire(key, 60);
    return count <= maxPerMinute;
  };
  try {
    // Cap at 2s so a slow Redis call doesn't eat into the 15s API timeout.
    return await Promise.race([
      redisOp(),
      new Promise<true>((r) => setTimeout(() => r(true), 2_000)),
    ]);
  } catch {
    // Redis failure is non-fatal — allow the request.
    return true;
  }
}

// ── Error → status mapping (single source of truth) ──────────────────────────

export function errorStatus(message: string): number {
  if (message === "Unauthorized") return 401;
  if (message.startsWith("Forbidden")) return 403;
  if (message.startsWith("Not found")) return 404;
  return 500;
}

// ── withApiGuard ──────────────────────────────────────────────────────────────

export interface ApiGuardOpts {
  /** Hard timeout in ms. Defaults to API_TIMEOUT_MS (15 000). Ignored when noTimeout is true. */
  timeoutMs?: number;
  /** Bypass the 15s API timeout limit (e.g. for async/long-running AI model calls). */
  noTimeout?: boolean;
  /**
   * Rate-limit bucket key (e.g. "qk/enquiries"). When omitted, rate limiting
   * is skipped. The tenant id is read from the x-tenant-id header set by
   * middleware, so no extra wiring is needed in the route.
   */
  rateLimitKey?: string;
  maxPerMinute?: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (req: NextRequest, ctx: { params: any }) => Promise<NextResponse>;
type SimpleHandler = () => Promise<NextResponse>;

/**
 * Wraps a Next.js route handler with:
 *   1. Hard 15s timeout → 504
 *   2. Unified Unauthorized→401 / Forbidden→403 / other→500 error mapping
 *   3. Optional per-tenant fixed-window rate limit (no-op when DISABLE_REDIS=true)
 *
 * Usage:
 *   export const GET  = withApiGuard(async ()      => { ... });
 *   export const POST = withApiGuard(async (req)   => { ... });
 *   export const GET  = withApiGuard(async (req, { params }) => { ... });
 */
export function withApiGuard(
  handler: Handler | SimpleHandler,
  opts: ApiGuardOpts = {}
): Handler {
  const timeoutMs = opts.timeoutMs ?? API_TIMEOUT_MS;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return async (req: NextRequest, ctx: { params: any }) => {
    if (opts.rateLimitKey) {
      const tenantId = req.headers.get("x-tenant-id") ?? "unknown";
      const allowed = await checkRateLimit(tenantId, opts.rateLimitKey, opts.maxPerMinute);
      if (!allowed) {
        return NextResponse.json({ error: "Too many requests" }, { status: 429 });
      }
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const ua = req.headers.get("user-agent") ?? null;

    const bypassTimeout = opts.noTimeout === true || timeoutMs <= 0;

    try {
      const result = await runWithRequestContext({ ip, ua }, () => {
        if (bypassTimeout) {
          return (handler as Handler)(req, ctx);
        }
        const timeout = new Promise<NextResponse>((resolve) =>
          setTimeout(
            () => resolve(NextResponse.json({ error: "Request timed out" }, { status: 504 })),
            timeoutMs
          )
        );
        return Promise.race([(handler as Handler)(req, ctx), timeout]);
      });
      // Fire-and-forget metering: record one api_call per guarded request.
      const tenantId = req.headers.get("x-tenant-id");
      if (tenantId) {
        const routePath = new URL(req.url).pathname;
        void recordMetric(tenantId, {
          moduleId: "api",
          metric: "api_call",
          value: 1,
          metadata: { path: routePath, method: req.method },
        });
      }
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Internal error";
      return NextResponse.json({ error: message }, { status: errorStatus(message) });
    }
  };
}

