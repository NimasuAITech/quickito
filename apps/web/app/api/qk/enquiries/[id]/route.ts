import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getEnquiry, updateEnquiry, type UpdateEnquiryInput } from "@nimasu/qk-enquiry";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:enquiry:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await getEnquiry(tenant.id, id);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data });
});

export const PATCH = withApiGuard(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:enquiry:update")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as UpdateEnquiryInput;
  const updated = await updateEnquiry(tenant.id, id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: body.status !== undefined ? "qk:enquiry.status_changed" : "qk:enquiry.updated", moduleId: "qk-enquiry", resourceType: "enquiry", resourceId: updated.id, ...(body.status !== undefined ? { metadata: { status: body.status } } : {}) });
  return NextResponse.json({ data: updated });
});

