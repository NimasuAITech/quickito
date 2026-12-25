import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listPurchaseRequests, createPurchaseRequest, type CreatePurchaseRequestInput } from "@nimasu/qk-purchase";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:purchase:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listPurchaseRequests(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:purchase:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as CreatePurchaseRequestInput;
  const row = await createPurchaseRequest(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:purchase_request.created", moduleId: "qk-purchase", resourceType: "purchase_request", resourceId: row.id, metadata: { prNo: row.prNo, source: row.source } });
  return NextResponse.json({ data: row }, { status: 201 });
});

