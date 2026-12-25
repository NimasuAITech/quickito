import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listDispatches, createDispatch, type CreateDispatchInput } from "@nimasu/qk-billing";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:dispatch:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listDispatches(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:dispatch:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as CreateDispatchInput;
  const row = await createDispatch(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:dispatch.created", moduleId: "qk-billing", resourceType: "dispatch", resourceId: row.id, metadata: { dispatchNo: row.dispatchNo } });
  return NextResponse.json({ data: row }, { status: 201 });
});

