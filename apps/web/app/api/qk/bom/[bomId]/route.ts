import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getBom, updateBom, type UpdateBomInput } from "@nimasu/qk-bom";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (_req: NextRequest, { params }: { params: Promise<{ bomId: string }> }) => {
  const { bomId } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:bom:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await getBom(tenant.id, bomId);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data });
});

export const PATCH = withApiGuard(async (req: NextRequest, { params }: { params: Promise<{ bomId: string }> }) => {
  const { bomId } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:bom:update")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as UpdateBomInput;
  const row = await updateBom(tenant.id, bomId, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:bom.updated", moduleId: "qk-bom", resourceType: "bom", resourceId: bomId, metadata: {} });
  return NextResponse.json({ data: row });
});

