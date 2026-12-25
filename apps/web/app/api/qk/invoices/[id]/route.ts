import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getInvoice } from "@nimasu/qk-billing";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (_req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:invoice:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await getInvoice(tenant.id, id);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data });
});

