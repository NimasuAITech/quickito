import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { submitPurchaseOrder } from "@nimasu/qk-purchase";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:purchase:update")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const row = await submitPurchaseOrder(tenant.id, qkUser.id, id);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:purchase_order.submitted", moduleId: "qk-purchase", resourceType: "purchase_order", resourceId: id });
  return NextResponse.json({ data: row });
});

