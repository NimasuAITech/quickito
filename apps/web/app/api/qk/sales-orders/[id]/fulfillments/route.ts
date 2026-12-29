import { syncSalesOrderDocs } from "@nimasu/qk-billing";
import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { recordFulfillment, type RecordFulfillmentInput } from "@nimasu/qk-sales";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:sales-order:fulfill")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as RecordFulfillmentInput;
  if (!body.soItemId) return NextResponse.json({ error: "soItemId is required" }, { status: 400 });
  const row = await recordFulfillment(tenant.id, qkUser.id, id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:sales_order.fulfilled", moduleId: "qk-sales", resourceType: "sales_order", resourceId: id, metadata: { soItemId: body.soItemId, qty: body.qty } });
  await syncSalesOrderDocs(tenant.id, qkUser.id, id).catch((e) => console.error("Order document sync failed", e));
  return NextResponse.json({ data: row }, { status: 201 });
});

