import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { cancelEinvoice } from "@nimasu/qk-compliance";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:compliance:cancel-einvoice")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const cancelReason: string = body.cancelReason ?? "Cancelled by user";
  const result = await cancelEinvoice(tenant.id, id, cancelReason);
  if (!result.success) {
    return NextResponse.json({ error: result.errorMessage ?? "IRN cancellation failed", code: result.errorCode }, { status: 422 });
  }
  void logAuditEvent({
    tenantId: tenant.id, actorUserId: qkUser.id,
    action: "qk:einvoice.irn_cancelled", moduleId: "qk-compliance",
    resourceType: "invoice", resourceId: id,
    metadata: { cancelReason },
  });
  return NextResponse.json({ data: { cancelled: true } });
});

