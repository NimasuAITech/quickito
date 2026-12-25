import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listQuotations, createQuotation, type CreateQuotationInput } from "@nimasu/qk-enquiry";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:quotation:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listQuotations(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:quotation:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as CreateQuotationInput;
  if (body.enquiryId && !can(qkUser, "qk:quotation:convert")) return NextResponse.json({ error: "Forbidden: convert" }, { status: 403 });
  if (!body.items || body.items.length === 0) return NextResponse.json({ error: "At least one line item is required" }, { status: 400 });
  const quotation = await createQuotation(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:quotation.created", moduleId: "qk-enquiry", resourceType: "quotation", resourceId: quotation.id, ...(body.enquiryId ? { metadata: { convertedFromEnquiry: body.enquiryId } } : {}) });
  return NextResponse.json({ data: quotation }, { status: 201 });
});

