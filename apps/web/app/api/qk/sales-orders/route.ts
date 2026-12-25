import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listSalesOrders, createSalesOrder, type CreateSalesOrderInput } from "@nimasu/qk-sales";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:sales-order:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listSalesOrders(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:sales-order:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as CreateSalesOrderInput;
  const row = await createSalesOrder(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:sales_order.created", moduleId: "qk-sales", resourceType: "sales_order", resourceId: row.id, metadata: { soNo: row.soNo, partyId: body.partyId ?? null } });
  return NextResponse.json({ data: row }, { status: 201 });
});

