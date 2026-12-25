import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { completeFollowup } from "@nimasu/qk-enquiry";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:followup:manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const done = await completeFollowup(tenant.id, id);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:followup.completed", moduleId: "qk-enquiry", resourceType: "followup", resourceId: done.id });
  return NextResponse.json({ data: done });
});

