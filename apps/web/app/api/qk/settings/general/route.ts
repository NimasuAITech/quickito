import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { db, tenants } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import { invalidateTenantCache } from "@nimasu/core-tenant";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
void SLUG_RE;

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
    aiModel?: string;
    aiApiKey?: string;
    clearAiKey?: boolean;
  };
  const { name, slug: _ignoredSlug, aiModel, aiApiKey, clearAiKey, ...rest } = body;
  const trimmedName = name?.trim();
  const nextCurrency = rest.currency?.trim().toUpperCase();
  const nextCountry = rest.country?.trim().toUpperCase();

  if (!trimmedName || trimmedName.length < 2) {
    return NextResponse.json(
      { error: "Organisation name must be at least 2 characters" },
      { status: 400 }
    );
  }
  if (nextCurrency && !SUPPORTED_CURRENCIES[nextCurrency]) {
    return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });
  }

  const existingRow = await db.query.tenants.findFirst({ where: eq(tenants.id, tenant.id) });
  const currentMeta = (existingRow?.metadata ?? {}) as Record<string, unknown>;
  const prevAi = (currentMeta.aiConfig ?? {}) as { model?: string; apiKey?: string };
  const nextAiConfig: { model?: string; apiKey?: string } = { ...prevAi };
  if (typeof aiModel === "string") {
    if (aiModel.trim()) nextAiConfig.model = aiModel.trim();
    else delete nextAiConfig.model;
  }
  if (clearAiKey) {
    delete nextAiConfig.apiKey;
  } else if (typeof aiApiKey === "string" && aiApiKey.trim()) {
    nextAiConfig.apiKey = aiApiKey.trim();
  }
  const updatedMeta = {
    ...currentMeta,
    ...(nextCurrency ? { currency: nextCurrency } : {}),
    ...(nextCountry ? { country: nextCountry } : {}),
    ...(tenant.activeModules.includes("ai-gateway") ? { aiConfig: nextAiConfig } : {}),
  };

  await db
    .update(tenants)
    .set({
      name: trimmedName,
      metadata: updatedMeta,
      updatedAt: new Date(),
    })
    .where(eq(tenants.id, tenant.id));

  await invalidateTenantCache(tenant.id, tenant.slug).catch(() => {});

  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: tenantUser.id,
    action: "tenant:updated",
    moduleId: "platform",
    resourceType: "tenant",
    resourceId: tenant.id,
    metadata: { name: trimmedName },
  });

  return NextResponse.json({ data: { id: tenant.id, name: trimmedName, slug: tenant.slug } });
});
