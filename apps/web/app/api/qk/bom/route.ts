import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listBoms, createBom, type CreateBomInput } from "@nimasu/qk-bom";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:bom:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listBoms(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:bom:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as CreateBomInput;
  if (!body.itemId) return NextResponse.json({ error: "itemId is required" }, { status: 400 });
  const row = await createBom(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:bom.created", moduleId: "qk-bom", resourceType: "bom", resourceId: row.id, metadata: { bomNo: row.bomNo, itemId: body.itemId } });
  return NextResponse.json({ data: row }, { status: 201 });
});

