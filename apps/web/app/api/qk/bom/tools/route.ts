import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listTools, createTool, type CreateToolInput } from "@nimasu/qk-bom";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:bom:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listTools(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:process:manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as CreateToolInput;
  if (!body.code || !body.name) return NextResponse.json({ error: "code and name are required" }, { status: 400 });
  const row = await createTool(tenant.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:tool.created", moduleId: "qk-bom", resourceType: "tool", resourceId: row?.id, metadata: { code: body.code } });
  return NextResponse.json({ data: row }, { status: 201 });
});

