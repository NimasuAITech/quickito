import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { updateDeliveryStatus, type QkDeliveryStatus } from "@nimasu/qk-billing";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:dispatch:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as { status: QkDeliveryStatus };
  const row = await updateDeliveryStatus(tenant.id, id, body.status);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: `qk:delivery.${body.status}`, moduleId: "qk-billing", resourceType: "delivery", resourceId: id });
  return NextResponse.json({ data: row });
});

