import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { updateInvoiceStatus } from "@nimasu/qk-billing";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:invoice:cancel")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json().catch(() => ({})) as { reason?: string };
  const row = await updateInvoiceStatus(tenant.id, id, "cancelled", body.reason ?? null);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:invoice.cancelled", moduleId: "qk-billing", resourceType: "invoice", resourceId: id, metadata: { invoiceNo: row.invoiceNo } });
  return NextResponse.json({ data: row });
});

