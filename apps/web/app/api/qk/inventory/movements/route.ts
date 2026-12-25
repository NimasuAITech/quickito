import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listMovements } from "@nimasu/qk-inventory";
import { withApiGuard } from "@/lib/api-handler";

type MovementType = "in" | "out" | "adjust" | "transfer";

export const GET = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:inventory:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const sp = req.nextUrl.searchParams;
  const filters: { warehouseId?: string; itemId?: string; movementType?: MovementType; limit?: number } = {};
  const warehouseId = sp.get("warehouseId");
  const itemId = sp.get("itemId");
  const movementType = sp.get("movementType") as MovementType | null;
  const limit = sp.get("limit");
  if (warehouseId) filters.warehouseId = warehouseId;
  if (itemId) filters.itemId = itemId;
  if (movementType) filters.movementType = movementType;
  if (limit) filters.limit = Number(limit);
  const data = await listMovements(tenant.id, filters);
  return NextResponse.json({ data });
});

