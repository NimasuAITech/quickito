import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { generateEinvoice } from "@nimasu/qk-compliance";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (_req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:compliance:generate-einvoice")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { result, logId } = await generateEinvoice(tenant.id, id);
  if (!result.success) {
    return NextResponse.json({ error: result.errorMessage ?? "IRN generation failed", code: result.errorCode, logId }, { status: 422 });
  }
  void logAuditEvent({
    tenantId: tenant.id, actorUserId: qkUser.id,
    action: "qk:einvoice.irn_generated", moduleId: "qk-compliance",
    resourceType: "invoice", resourceId: id,
    metadata: { irn: result.irn, ackNo: result.ackNo },
  });
  return NextResponse.json({ data: { irn: result.irn, ackNo: result.ackNo, ackDate: result.ackDate, logId } });
});

