import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { createPurchaseOrderFromRequest } from "@nimasu/qk-purchase";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params;
    const [tenant, { qkUser }] = await Promise.all([
      requireTenantContext(),
      requireSession(),
    ]);
    if (!can(qkUser, "qk:purchase:create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const body = (await req.json().catch(() => ({}))) as { supplierId?: string | null };
    const po = await createPurchaseOrderFromRequest(
      tenant.id,
      qkUser.id,
      id,
      body.supplierId ?? null
    );
    void logAuditEvent({
      tenantId: tenant.id,
      actorUserId: qkUser.id,
      action: "qk:purchase_order.created_from_pr",
      moduleId: "qk-purchase",
      resourceType: "purchase_order",
      resourceId: po.id,
      metadata: { prId: id, poNo: po.poNo },
    });
    return NextResponse.json({ data: po }, { status: 201 });
  }
);
