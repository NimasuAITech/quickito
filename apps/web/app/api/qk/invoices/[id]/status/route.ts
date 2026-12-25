import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { updateInvoiceStatus, type QkInvoiceStatus } from "@nimasu/qk-billing";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);

  const body = (await req.json()) as { status: QkInvoiceStatus; cancelReason?: string };

  if (body.status === "cancelled") {
    if (!can(qkUser, "qk:invoice:cancel")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  } else {
    if (!can(qkUser, "qk:invoice:update")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const row = await updateInvoiceStatus(tenant.id, id, body.status, body.cancelReason);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: `qk:invoice.${body.status}`, moduleId: "qk-billing", resourceType: "invoice", resourceId: id });
  return NextResponse.json({ data: row });
});

