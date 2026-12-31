import { headers } from "next/headers";
import { resolveTenantBySlug, resolveTenantByCustomDomain } from "@nimasu/core-tenant";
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

