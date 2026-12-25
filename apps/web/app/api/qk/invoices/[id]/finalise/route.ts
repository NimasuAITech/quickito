import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { updateInvoiceStatus } from "@nimasu/qk-billing";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (_req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:invoice:update")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const row = await updateInvoiceStatus(tenant.id, id, "finalised");
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:invoice.finalised", moduleId: "qk-billing", resourceType: "invoice", resourceId: id, metadata: { invoiceNo: row.invoiceNo } });
  return NextResponse.json({ data: row });
});

