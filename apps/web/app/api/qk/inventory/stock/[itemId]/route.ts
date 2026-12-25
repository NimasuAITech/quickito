import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getItemStock } from "@nimasu/qk-inventory";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (_req: NextRequest, { params }: { params: Promise<{ itemId: string }> }) => {
  const { itemId } = await params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:inventory:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await getItemStock(tenant.id, itemId);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data });
});

