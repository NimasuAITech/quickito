import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { createSalesOrderFromQuotation } from "@nimasu/qk-sales";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:sales-order:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as { quotationId?: string };
  if (!body.quotationId) return NextResponse.json({ error: "quotationId is required" }, { status: 400 });
  const row = await createSalesOrderFromQuotation(tenant.id, qkUser.id, body.quotationId);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:sales_order.created", moduleId: "qk-sales", resourceType: "sales_order", resourceId: row.id, metadata: { soNo: row.soNo, quotationId: body.quotationId, source: "quotation" } });
  return NextResponse.json({ data: row }, { status: 201 });
});

