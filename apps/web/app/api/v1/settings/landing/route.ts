import { type NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { updateLandingConfig } from "@nimasu/platform-landing-page";
import { db, tenants } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import { invalidateTenantCache } from "@nimasu/core-tenant";

export interface StaticLandingConfig {
  enabled: boolean;
  entry: string;
  files: Record<string, string>;
}

const ALLOWED_EXT = /\.(html?|css|js|svg)$/i;

export async function POST(req: NextRequest) {
  try {
    const tenant = await requireTenantContext();
    const body = await req.formData();

    await updateLandingConfig(tenant.id, {
      headline: (body.get("headline") as string) || null,
      tagline: (body.get("tagline") as string) || null,
      bodyText: (body.get("bodyText") as string) || null,
      ctaLabel: (body.get("ctaLabel") as string) || null,
      ctaHref: (body.get("ctaHref") as string) || null,
      published: body.get("published") === "true",
    });

    const row = await db.query.tenants.findFirst({ where: eq(tenants.id, tenant.id) });
    const currentMeta = (row?.metadata ?? {}) as Record<string, unknown>;
    const prevStatic = (currentMeta.staticLanding as StaticLandingConfig | undefined) ?? {
      enabled: false,
      entry: "index.html",
      files: {},
    };

    const clearFiles = body.get("clearStaticFiles") === "true";
    const nextFiles: Record<string, string> = clearFiles ? {} : { ...(prevStatic.files ?? {}) };

    const uploaded = body.getAll("staticFiles");
    for (const item of uploaded) {
      if (item instanceof File && item.size > 0) {
        const cleanName = item.name.split("/").pop()?.trim() ?? "";
        if (!cleanName || !ALLOWED_EXT.test(cleanName)) continue;
        nextFiles[cleanName] = await item.text();
      }
    }

    const entryInput = ((body.get("staticEntry") as string) || prevStatic.entry || "index.html").trim();
    const fileKeys = Object.keys(nextFiles);
    const entry = nextFiles[entryInput]
      ? entryInput
      : nextFiles["index.html"]
      ? "index.html"
      : fileKeys[0] ?? "index.html";

    const nextStatic: StaticLandingConfig = {
      enabled: body.get("staticEnabled") === "true",
      entry,
      files: nextFiles,
    };

    await db
      .update(tenants)
      .set({
        metadata: { ...currentMeta, staticLanding: nextStatic },
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, tenant.id));

    await invalidateTenantCache(tenant.id, tenant.slug).catch(() => {});

    return NextResponse.redirect(
      new URL("/dashboard/settings/landing", req.url)
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
