import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { publishBom } from "@nimasu/qk-bom";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (_req: NextRequest, { params }: { params: Promise<{ bomId: string }> }) => {
  const { bomId } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:bom:publish")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const row = await publishBom(tenant.id, bomId);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:bom.published", moduleId: "qk-bom", resourceType: "bom", resourceId: bomId, metadata: {} });
  return NextResponse.json({ data: row });
});

