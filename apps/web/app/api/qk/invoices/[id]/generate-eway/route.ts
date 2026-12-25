import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { generateEwayBill } from "@nimasu/qk-compliance";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:compliance:generate-eway")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const opts = { vehicleNo: body.vehicleNo ?? null, distance: body.distance ?? null };
  const result = await generateEwayBill(tenant.id, id, opts);
  if (!result.success) {
    return NextResponse.json({ error: result.errorMessage ?? "E-way bill generation failed", code: result.errorCode }, { status: 422 });
  }
  void logAuditEvent({
    tenantId: tenant.id, actorUserId: qkUser.id,
    action: "qk:einvoice.eway_generated", moduleId: "qk-compliance",
    resourceType: "invoice", resourceId: id,
    metadata: { ewayBillNo: result.ewayBillNo },
  });
  return NextResponse.json({ data: { ewayBillNo: result.ewayBillNo } });
});

