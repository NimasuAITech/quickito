import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { db, tenants } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import { invalidateTenantCache } from "@nimasu/core-tenant";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";
import { encryptAiKey } from "@nimasu/platform-ai-gateway";

export const PATCH = withApiGuard(async (req: NextRequest) => {
  const [tenant, { tenantUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  if (tenantUser.tenantRole !== "owner" && tenantUser.tenantRole !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!tenant.activeModules.includes("ai-gateway")) {
    return NextResponse.json({ error: "AI Gateway module is not enabled" }, { status: 403 });
  }

  const body = (await req.json()) as {
    baseUrl?: string;
    model?: string;
    apiKey?: string;
    clearApiKey?: boolean;
  };

  const existingRow = await db.query.tenants.findFirst({ where: eq(tenants.id, tenant.id) });
  const currentMeta = (existingRow?.metadata ?? {}) as Record<string, unknown>;
  const prevAi = (currentMeta.aiConfig ?? {}) as { baseUrl?: string; model?: string; apiKey?: string };
  const nextAiConfig: { baseUrl?: string; model?: string; apiKey?: string } = { ...prevAi };

  if (typeof body.baseUrl === "string") {
    if (body.baseUrl.trim()) nextAiConfig.baseUrl = body.baseUrl.trim();
    else delete nextAiConfig.baseUrl;
  }
  if (typeof body.model === "string") {
    if (body.model.trim()) nextAiConfig.model = body.model.trim();
    else delete nextAiConfig.model;
  }
  if (body.clearApiKey) {
    delete nextAiConfig.apiKey;
  } else if (typeof body.apiKey === "string" && body.apiKey.trim()) {
    nextAiConfig.apiKey = await encryptAiKey(body.apiKey.trim());
  }

  await db
    .update(tenants)
    .set({
      metadata: { ...currentMeta, aiConfig: nextAiConfig },
      updatedAt: new Date(),
    })
    .where(eq(tenants.id, tenant.id));

  await invalidateTenantCache(tenant.id, tenant.slug).catch(() => {});

  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: tenantUser.id,
    action: "tenant:ai_config_updated",
    moduleId: "ai-gateway",
    resourceType: "tenant",
    resourceId: tenant.id,
    metadata: { hasBaseUrl: Boolean(nextAiConfig.baseUrl), model: nextAiConfig.model ?? null },
  });

  return NextResponse.json({
    data: {
      baseUrl: nextAiConfig.baseUrl ?? "",
      model: nextAiConfig.model ?? "",
      hasApiKey: Boolean(nextAiConfig.apiKey),
    },
  });
});
