import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { createPurchaseOrderFromRequest } from "@nimasu/qk-purchase";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:purchase:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as { prId?: string; supplierId?: string | null };
  if (!body.prId) return NextResponse.json({ error: "prId is required" }, { status: 400 });
  const row = await createPurchaseOrderFromRequest(tenant.id, qkUser.id, body.prId, body.supplierId ?? null);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:purchase_order.created", moduleId: "qk-purchase", resourceType: "purchase_order", resourceId: row.id, metadata: { poNo: row.poNo, fromPr: body.prId } });
  return NextResponse.json({ data: row }, { status: 201 });
});

