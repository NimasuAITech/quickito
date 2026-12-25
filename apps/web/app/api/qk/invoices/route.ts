import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listInvoices, createInvoice, type CreateInvoiceInput } from "@nimasu/qk-billing";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:invoice:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listInvoices(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:invoice:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as CreateInvoiceInput;
  const row = await createInvoice(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:invoice.created", moduleId: "qk-billing", resourceType: "invoice", resourceId: row.id, metadata: { invoiceNo: row.invoiceNo, soId: body.soId ?? null } });
  return NextResponse.json({ data: row }, { status: 201 });
});

