import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listEnquiries, createEnquiry, type CreateEnquiryInput } from "@nimasu/qk-enquiry";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";
import { withTenant } from "@nimasu/qk-db";
import { qkParties } from "@nimasu/qk-db";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:enquiry:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listEnquiries(tenant.id);
  return NextResponse.json({ data });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:enquiry:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json()) as CreateEnquiryInput & {
    newParty?: {
      name: string;
      phone?: string | null;
      countryCode?: string | null;
      customerOwner?: string | null;
    } | null;
  };

  if (!body.subject || !body.subject.trim()) return NextResponse.json({ error: "subject is required" }, { status: 400 });

  // If a new party was requested, create it in qk_parties.
  let resolvedPartyId = body.partyId ?? null;
  if (body.newParty?.name?.trim()) {
    const customerName = body.newParty.name.trim();
    const fullPhone = body.newParty.phone
      ? `${body.newParty.countryCode ?? "+91"} ${body.newParty.phone}`.trim()
      : null;
    const [newParty] = await withTenant(tenant.id, async (tx) =>
      tx
        .insert(qkParties)
        .values({
          tenantId: tenant.id,
          kind: "customer",
          name: customerName,
          ...(fullPhone ? { phone: fullPhone } : {}),
          ...(body.newParty?.customerOwner ? { contactPerson: body.newParty.customerOwner } : {}),
        })
        .returning({ id: qkParties.id })
    );
    if (newParty) resolvedPartyId = newParty.id;
  }

  const enquiry = await createEnquiry(tenant.id, qkUser.id, { ...body, partyId: resolvedPartyId });
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:enquiry.created", moduleId: "qk-enquiry", resourceType: "enquiry", resourceId: enquiry.id });
  return NextResponse.json({ data: enquiry }, { status: 201 });
});

