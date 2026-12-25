import { type NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { updateLandingConfig } from "@nimasu/platform-landing-page";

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

    return NextResponse.redirect(
      new URL("/dashboard/settings/landing", req.url)
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

