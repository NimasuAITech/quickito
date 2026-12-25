import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listStockBalances } from "@nimasu/qk-inventory";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:inventory:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const warehouseId = req.nextUrl.searchParams.get("warehouseId") ?? undefined;
  const data = await listStockBalances(tenant.id, warehouseId ? { warehouseId } : undefined);
  return NextResponse.json({ data });
});

