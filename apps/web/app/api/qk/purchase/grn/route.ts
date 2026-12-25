import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listGrns, createGrn, type CreateGrnInput } from "@nimasu/qk-purchase";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:purchase:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listGrns(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:purchase:receive")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as CreateGrnInput;
  const row = await createGrn(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:grn.received", moduleId: "qk-purchase", resourceType: "grn", resourceId: row.id, metadata: { grnNo: row.grnNo, poId: body.poId ?? null, warehouseId: body.warehouseId } });
  return NextResponse.json({ data: row }, { status: 201 });
});

