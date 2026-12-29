import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { db, tenants } from "@nimasu/db-core";
import { eq, and, ne } from "drizzle-orm";
import { invalidateTenantCache } from "@nimasu/core-tenant";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const PATCH = withApiGuard(async (req: NextRequest) => {
  const [tenant, { tenantUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  if (tenantUser.tenantRole !== "owner" && tenantUser.tenantRole !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    name?: string;
    slug?: string;
    currency?: string;
    country?: string;
  };
  const name = body.name?.trim();
  const nextSlug = body.slug?.trim().toLowerCase();
  const nextCurrency = body.currency?.trim().toUpperCase();
  const nextCountry = body.country?.trim().toUpperCase();

  if (!name || name.length < 2) {
    return NextResponse.json(
      { error: "Organisation name must be at least 2 characters" },
      { status: 400 }
    );
  }
  if (nextCurrency && !SUPPORTED_CURRENCIES[nextCurrency]) {
    return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });
  }
  if (nextSlug !== undefined) {
    if (!nextSlug || !SLUG_RE.test(nextSlug)) {
      return NextResponse.json(
        { error: "Slug must contain lowercase letters, numbers, and hyphens only" },
        { status: 400 }
      );
    }
    if (nextSlug !== tenant.slug) {
      const existing = await db
        .select({ id: tenants.id })
        .from(tenants)
        .where(and(eq(tenants.slug, nextSlug), ne(tenants.id, tenant.id)))
        .limit(1);
      if (existing.length > 0) {
        return NextResponse.json({ error: "That URL slug is already in use" }, { status: 409 });
      }
    }
  }

  const existingRow = await db.query.tenants.findFirst({ where: eq(tenants.id, tenant.id) });
  const currentMeta = (existingRow?.metadata ?? {}) as Record<string, unknown>;
  const updatedMeta = {
    ...currentMeta,
    ...(nextCurrency ? { currency: nextCurrency } : {}),
    ...(nextCountry ? { country: nextCountry } : {}),
  };

  await db
    .update(tenants)
    .set({
      name,
      ...(nextSlug && nextSlug !== tenant.slug ? { slug: nextSlug } : {}),
      metadata: updatedMeta,
      updatedAt: new Date(),
    })
    .where(eq(tenants.id, tenant.id));

  await invalidateTenantCache(tenant.id, tenant.slug).catch(() => {});
  if (nextSlug && nextSlug !== tenant.slug) {
    await invalidateTenantCache(tenant.id, nextSlug).catch(() => {});
  }

  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: tenantUser.id,
    action: "tenant:updated",
    moduleId: "platform",
    resourceType: "tenant",
    resourceId: tenant.id,
    metadata: { name, ...(nextSlug ? { slug: nextSlug } : {}) },
  });

  return NextResponse.json({ data: { id: tenant.id, name, slug: nextSlug ?? tenant.slug } });
});
