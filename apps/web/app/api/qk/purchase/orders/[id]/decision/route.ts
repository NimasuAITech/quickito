import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { decidePurchaseOrder } from "@nimasu/qk-purchase";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { tenantUser, qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  const isOwnerOrAdmin = tenantUser.tenantRole === "owner" || tenantUser.tenantRole === "admin";
  if (!isOwnerOrAdmin && !can(qkUser, "qk:purchase:approve")) {
    return NextResponse.json({ error: "Only Admin or Owner can approve purchase orders" }, { status: 403 });
  }
  const body = (await req.json()) as { decision?: "approved" | "rejected"; note?: string | null };
  if (body.decision !== "approved" && body.decision !== "rejected") return NextResponse.json({ error: "decision must be 'approved' or 'rejected'" }, { status: 400 });
  const row = await decidePurchaseOrder(tenant.id, qkUser.id, id, body.decision, body.note ?? null);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: body.decision === "approved" ? "qk:purchase_order.approved" : "qk:purchase_order.rejected", moduleId: "qk-purchase", resourceType: "purchase_order", resourceId: id, metadata: { decision: body.decision } });
  return NextResponse.json({ data: row });
});

