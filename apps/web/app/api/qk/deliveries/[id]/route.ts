import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getDelivery, updateDelivery, type QkDeliveryStatus } from "@nimasu/qk-billing";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (_req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:dispatch:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await getDelivery(tenant.id, id);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data });
});

export const PATCH = withApiGuard(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:dispatch:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json()) as {
    status?: QkDeliveryStatus;
    deliveryDate?: string | null;
    expectedDeliveryAt?: string | null;
    deliveryAddress?: string | null;
    notes?: string | null;
  };

  const row = await updateDelivery(tenant.id, id, body);
  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: qkUser.id,
    action: "qk:delivery.updated",
    moduleId: "qk-billing",
    resourceType: "delivery",
    resourceId: id,
    metadata: { status: row.status },
  });
  return NextResponse.json({ data: row });
});
