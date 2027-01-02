import { headers } from "next/headers";
import { resolveTenantBySlug, resolveTenantByCustomDomain } from "@nimasu/core-tenant";
import { db, tenants } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import { decryptAiKey } from "@nimasu/platform-ai-gateway";
import type { TenantContext } from "@nimasu/types";

export async function getTenantContext(): Promise<TenantContext | null> {
  const headersList = await headers();
  const tenantId = headersList.get("x-tenant-id");

  // If middleware set tenant headers from cache, construct from headers
  if (tenantId) {
    const slug = headersList.get("x-tenant-slug") ?? "";
    const status = headersList.get("x-tenant-status") ?? "active";
    const modulesHeader = headersList.get("x-tenant-modules") ?? "";
    const activeModules = modulesHeader ? modulesHeader.split(",") : [];

    const rawName = headersList.get("x-tenant-name");
    let name = slug;
    if (rawName) {
      try {
        name = decodeURIComponent(rawName);
      } catch {
        name = rawName;
      }
    }

    return {
      id: tenantId,
      slug,
      name,
      status: status as TenantContext["status"],
      planId: "",
      activeModules,
      metadata: {},
    };
  }

  // Cache miss — resolve from DB (also populates Redis cache for next request)
  const pendingSlug = headersList.get("x-tenant-slug-pending");
  if (pendingSlug) {
    return resolveTenantBySlug(pendingSlug);
  }

  return null;
}

export async function requireTenantContext(): Promise<TenantContext> {
  const ctx = await getTenantContext();
  if (!ctx) throw new Error("No tenant context");
  return ctx;
}

export async function getTenantMetadata(tenantId: string): Promise<Record<string, unknown>> {
  const row = await db.query.tenants.findFirst({
    where: eq(tenants.id, tenantId),
    columns: { metadata: true },
  });
  return (row?.metadata ?? {}) as Record<string, unknown>;
}

export async function getTenantAiConfig(tenantId: string): Promise<{
  baseUrl?: string;
  model?: string;
  apiKey?: string;
}> {
  const meta = await getTenantMetadata(tenantId);
  const cfg = (meta.aiConfig ?? {}) as { baseUrl?: unknown; model?: unknown; apiKey?: unknown };
  const decryptedKey = typeof cfg.apiKey === "string" && cfg.apiKey ? await decryptAiKey(cfg.apiKey) : "";
  return {
    ...(typeof cfg.baseUrl === "string" && cfg.baseUrl ? { baseUrl: cfg.baseUrl } : {}),
    ...(typeof cfg.model === "string" && cfg.model ? { model: cfg.model } : {}),
    ...(decryptedKey ? { apiKey: decryptedKey } : {}),
  };
}

