import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listPurchaseOrders, createPurchaseOrder, type CreatePurchaseOrderInput } from "@nimasu/qk-purchase";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:purchase:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listPurchaseOrders(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:purchase:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as CreatePurchaseOrderInput;
  const row = await createPurchaseOrder(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:purchase_order.created", moduleId: "qk-purchase", resourceType: "purchase_order", resourceId: row.id, metadata: { poNo: row.poNo, supplierId: body.supplierId ?? null } });
  return NextResponse.json({ data: row }, { status: 201 });
});

