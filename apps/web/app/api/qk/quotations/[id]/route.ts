import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getQuotation, updateQuotationStatus, type QkQuotationStatus } from "@nimasu/qk-enquiry";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

const VALID_STATUSES: QkQuotationStatus[] = ["draft", "sent", "accepted", "rejected", "expired"];

export const GET = withApiGuard(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:quotation:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await getQuotation(tenant.id, id);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data });
});

export const PATCH = withApiGuard(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:quotation:update")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as { status?: QkQuotationStatus };
  if (!body.status || !VALID_STATUSES.includes(body.status)) return NextResponse.json({ error: "Valid status is required" }, { status: 400 });
  const updated = await updateQuotationStatus(tenant.id, id, body.status);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:quotation.status_changed", moduleId: "qk-enquiry", resourceType: "quotation", resourceId: updated.id, metadata: { status: body.status } });
  return NextResponse.json({ data: updated });
});

