import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getEinvoiceLog, getComplianceStatus } from "@nimasu/qk-compliance";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (_req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:invoice:read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const [log, status] = await Promise.all([
    getEinvoiceLog(tenant.id, id),
    getComplianceStatus(tenant.id, id),
  ]);
  return NextResponse.json({ data: { log, status } });
});

