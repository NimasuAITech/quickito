import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listOpenFollowups, addFollowup, type AddFollowupInput } from "@nimasu/qk-enquiry";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:enquiry:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listOpenFollowups(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:followup:manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as AddFollowupInput;
  if (!body.enquiryId) return NextResponse.json({ error: "enquiryId is required" }, { status: 400 });
  if (!body.note || !body.note.trim()) return NextResponse.json({ error: "note is required" }, { status: 400 });
  const followup = await addFollowup(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:followup.created", moduleId: "qk-enquiry", resourceType: "followup", resourceId: followup.id, metadata: { enquiryId: body.enquiryId } });
  return NextResponse.json({ data: followup }, { status: 201 });
});

