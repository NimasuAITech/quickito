import { requirePlatformAdmin } from "@/lib/platform-admin";
import { NextRequest, NextResponse } from "next/server";
import { db, moduleRegistry } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import { listModulePricing } from "@/lib/trial-billing";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  await requirePlatformAdmin();
  const items = await listModulePricing();
  return NextResponse.json({ data: items });
});

export const PATCH = withApiGuard(async (req: NextRequest) => {
  await requirePlatformAdmin();
  const body = (await req.json()) as {
    moduleId?: string;
    priceMonthlyUsd?: number;
    currencyOverrides?: Record<string, number>;
  };

  if (!body.moduleId) {
    return NextResponse.json({ error: "moduleId is required" }, { status: 400 });
  }
  const priceUsd = Number(body.priceMonthlyUsd);
  if (!Number.isFinite(priceUsd) || priceUsd < 0) {
    return NextResponse.json({ error: "priceMonthlyUsd must be a non-negative number" }, { status: 400 });
  }

  const row = await db.query.moduleRegistry.findFirst({
    where: eq(moduleRegistry.moduleId, body.moduleId),
  });
  if (!row) {
    return NextResponse.json({ error: "Module not found" }, { status: 404 });
  }

  const manifest = ((row.manifest ?? {}) as Record<string, any>);
  const updatedManifest = {
    ...manifest,
    pricing: {
      priceMonthlyUsd: Math.round(priceUsd * 100) / 100,
      currencyOverrides: body.currencyOverrides ?? manifest.pricing?.currencyOverrides ?? {},
    },
  };

  await db
    .update(moduleRegistry)
    .set({ manifest: updatedManifest as any })
    .where(eq(moduleRegistry.moduleId, body.moduleId));

  return NextResponse.json({ data: { moduleId: body.moduleId, pricing: updatedManifest.pricing } });
});
