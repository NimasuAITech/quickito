import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { transferStock, type TransferStockInput } from "@nimasu/qk-inventory";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:inventory:transfer")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json()) as TransferStockInput;
  if (!body.itemId || !body.fromWarehouseId || !body.toWarehouseId) return NextResponse.json({ error: "itemId, fromWarehouseId and toWarehouseId are required" }, { status: 400 });
  const rows = await transferStock(tenant.id, qkUser.id, body);
  void logAuditEvent({ tenantId: tenant.id, actorUserId: qkUser.id, action: "qk:stock.transferred", moduleId: "qk-inventory", resourceType: "stock_ledger", metadata: { itemId: body.itemId, from: body.fromWarehouseId, to: body.toWarehouseId, qty: body.qty } });
  return NextResponse.json({ data: rows }, { status: 201 });
});

