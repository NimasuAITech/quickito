import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can, upsertCompanyProfile } from "@nimasu/qk-shared";
import { logAuditEvent } from "@/lib/audit";
import type { CompanyProfileInput } from "@nimasu/types";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:company-profile:manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as Partial<CompanyProfileInput>;
  if (!body.legalName || !body.legalName.trim()) return NextResponse.json({ error: "legalName is required" }, { status: 400 });
  await upsertCompanyProfile(tenant.id, body as CompanyProfileInput);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:company-profile.updated", moduleId: "quickito" });
  return NextResponse.json({ ok: true });
});

