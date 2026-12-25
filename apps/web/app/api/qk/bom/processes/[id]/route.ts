import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getProcess, updateProcess, type UpdateProcessInput } from "@nimasu/qk-bom";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:bom:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await getProcess(tenant.id, id);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data });
});

export const PATCH = withApiGuard(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:process:manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as UpdateProcessInput;
  const row = await updateProcess(tenant.id, id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:process.updated", moduleId: "qk-bom", resourceType: "process", resourceId: id, metadata: {} });
  return NextResponse.json({ data: row });
});

