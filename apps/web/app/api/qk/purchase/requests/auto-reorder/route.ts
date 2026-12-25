import { NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { autoDraftReorderPr } from "@nimasu/qk-purchase";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:purchase:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const row = await autoDraftReorderPr(tenant.id, qkUser.id);
  if (row) {
    void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:purchase_request.created", moduleId: "qk-purchase", resourceType: "purchase_request", resourceId: row.id, metadata: { prNo: row.prNo, source: "auto" } });
  }
  return NextResponse.json({ data: row });
});

