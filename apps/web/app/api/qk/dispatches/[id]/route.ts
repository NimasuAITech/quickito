import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getDispatch, updateDispatch } from "@nimasu/qk-billing";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (_req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:dispatch:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await getDispatch(tenant.id, id);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data });
});

export const PATCH = withApiGuard(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:dispatch:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json()) as {
    deliveryIds?: string[];
    vehicleNo?: string | null;
    lrNo?: string | null;
    transporterName?: string | null;
    estimatedArrivalAt?: string | null;
    actualArrivalAt?: string | null;
    notes?: string | null;
  };

  const row = await updateDispatch(tenant.id, id, body);
  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: qkUser.id,
    action: "qk:dispatch.updated",
    moduleId: "qk-billing",
    resourceType: "dispatch",
    resourceId: id,
    metadata: { dispatchNo: row.dispatchNo, arrived: Boolean(row.actualArrivalAt) },
  });
  return NextResponse.json({ data: row });
});
