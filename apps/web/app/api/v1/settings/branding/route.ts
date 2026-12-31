import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { getBranding, updateBranding } from "@nimasu/platform-branding";
import { invalidateTenantCache } from "@nimasu/core-tenant";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

async function handleUpsert(req: NextRequest) {
  const [tenant, { tenantUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  if (tenantUser.tenantRole !== "owner" && tenantUser.tenantRole !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") ?? "";
  let primaryColor: string | undefined;
  let accentColor: string | undefined;
  let fontFamily: string | undefined;
  let emailFromName: string | undefined;

  if (contentType.includes("application/json")) {
    const body = (await req.json()) as {
      primaryColor?: string;
      accentColor?: string;
      fontFamily?: string;
      emailFromName?: string;
    };
    primaryColor = body.primaryColor?.trim();
    accentColor = body.accentColor?.trim();
    fontFamily = body.fontFamily?.trim();
    emailFromName = body.emailFromName?.trim();
  } else {
    const form = await req.formData();
    primaryColor = String(form.get("primaryColor") ?? "").trim() || undefined;
    accentColor = String(form.get("accentColor") ?? "").trim() || undefined;
    fontFamily = String(form.get("fontFamily") ?? "").trim() || undefined;
    emailFromName = String(form.get("emailFromName") ?? "").trim() || undefined;
  }

  if (primaryColor && !HEX_COLOR_RE.test(primaryColor)) {
    return NextResponse.json({ error: "Primary color must be a valid 6-digit hex code (e.g. #08775b)" }, { status: 400 });
  }
  if (accentColor && !HEX_COLOR_RE.test(accentColor)) {
    return NextResponse.json({ error: "Accent color must be a valid 6-digit hex code (e.g. #0ca77d)" }, { status: 400 });
  }

  const updated = await updateBranding(tenant.id, {
    ...(primaryColor ? { primaryColor } : {}),
    ...(accentColor ? { accentColor } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    ...(emailFromName !== undefined ? { emailFromName: emailFromName || null } : {}),
  });

  await invalidateTenantCache(tenant.id, tenant.slug).catch(() => {});

  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: tenantUser.id,
    action: "branding:updated",
    moduleId: "branding",
    resourceType: "branding_config",
    resourceId: tenant.id,
    metadata: { primaryColor: updated.primaryColor, accentColor: updated.accentColor, fontFamily: updated.fontFamily },
  });

  if (!contentType.includes("application/json")) {
    return NextResponse.redirect(new URL("/dashboard/settings/branding", req.url));
  }

  return NextResponse.json({ ok: true, branding: updated });
}

export const GET = withApiGuard(async () => {
  const tenant = await requireTenantContext();
  const branding = await getBranding(tenant.id);
  return NextResponse.json({ branding });
});

export const POST = withApiGuard(handleUpsert);
export const PATCH = withApiGuard(handleUpsert);
