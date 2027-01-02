import { requirePlatformAdmin } from "@/lib/platform-admin";
import { NextRequest, NextResponse } from "next/server";
import { db, tenants, tenantModules } from "@nimasu/db-core";
import { eq, and } from "drizzle-orm";
import { invalidateTenantCache } from "@nimasu/core-tenant";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { withApiGuard } from "@/lib/api-handler";

const VALID_STATUSES = ["trial", "active", "suspended", "cancelled"] as const;

export const PATCH = withApiGuard(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  await requirePlatformAdmin();
  const { id } = await params;
  const body = (await req.json()) as {
    status?: string;
    currency?: string;
    country?: string;
    activeModules?: string[];
    extendTrialDays?: number;
  };

  const tenant = await db.query.tenants.findFirst({ where: eq(tenants.id, id) });
  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  if (body.status && !VALID_STATUSES.includes(body.status as any)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }
  if (body.currency && !SUPPORTED_CURRENCIES[body.currency.toUpperCase()]) {
    return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });
  }

  const currentMeta = (tenant.metadata ?? {}) as Record<string, unknown>;
  const updatedMeta = {
    ...currentMeta,
    ...(body.currency ? { currency: body.currency.toUpperCase() } : {}),
    ...(body.country ? { country: body.country.toUpperCase() } : {}),
  };

  const updates: Record<string, unknown> = {
    metadata: updatedMeta,
    updatedAt: new Date(),
  };
  if (body.status) updates.status = body.status;
  if (typeof body.extendTrialDays === "number" && body.extendTrialDays > 0) {
    updates.trialEndsAt = new Date(Date.now() + body.extendTrialDays * 86_400_000);
  }

  await db.update(tenants).set(updates).where(eq(tenants.id, id));

  if (Array.isArray(body.activeModules)) {
    const existing = await db.select().from(tenantModules).where(eq(tenantModules.tenantId, id));
    const desired = new Set(body.activeModules);
    for (const row of existing) {
      const nextStatus = desired.has(row.moduleId) ? "active" : "disabled";
      if (row.status !== nextStatus) {
        await db
          .update(tenantModules)
          .set({ status: nextStatus })
          .where(and(eq(tenantModules.tenantId, id), eq(tenantModules.moduleId, row.moduleId)));
      }
    }
    const existingIds = new Set(existing.map((e) => e.moduleId));
    const toInsert = body.activeModules.filter((m) => !existingIds.has(m));
    if (toInsert.length > 0) {
      await db
        .insert(tenantModules)
        .values(toInsert.map((moduleId) => ({ tenantId: id, moduleId, status: "active" as const })))
        .onConflictDoNothing();
    }
  }

  await invalidateTenantCache(tenant.id, tenant.slug).catch(() => {});

  return NextResponse.json({ data: { id, status: body.status ?? tenant.status, metadata: updatedMeta } });
});
