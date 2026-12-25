import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { adjustStock, type AdjustStockInput } from "@nimasu/qk-inventory";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:inventory:adjust")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as AdjustStockInput;
  if (!body.itemId || !body.warehouseId) return NextResponse.json({ error: "itemId and warehouseId are required" }, { status: 400 });
  const row = await adjustStock(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:stock.adjusted", moduleId: "qk-inventory", resourceType: "stock_ledger", resourceId: row.id, metadata: { itemId: body.itemId, warehouseId: body.warehouseId, quantityChange: body.quantityChange } });
  return NextResponse.json({ data: row }, { status: 201 });
});

