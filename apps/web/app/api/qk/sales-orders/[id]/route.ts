import { syncSalesOrderDocs } from "@nimasu/qk-billing";
import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getSalesOrder, updateSalesOrderStatus, type SalesOrderStatus } from "@nimasu/qk-sales";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:sales-order:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await getSalesOrder(tenant.id, id);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data });
});

export const PATCH = withApiGuard(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:sales-order:update")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as { status?: SalesOrderStatus };
  if (!body.status) return NextResponse.json({ error: "status is required" }, { status: 400 });
  const row = await updateSalesOrderStatus(tenant.id, id, body.status);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:sales_order.status_changed", moduleId: "qk-sales", resourceType: "sales_order", resourceId: id, metadata: { status: body.status } });
  await syncSalesOrderDocs(tenant.id, qkUser.id, id).catch((e) => console.error("Order document sync failed", e));
  return NextResponse.json({ data: row });
});

