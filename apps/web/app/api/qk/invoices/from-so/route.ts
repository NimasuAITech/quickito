import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { prefillInvoiceFromSo } from "@nimasu/qk-billing";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (req: NextRequest) => {
  const soId = req.nextUrl.searchParams.get("soId");
  if (!soId) return NextResponse.json({ error: "soId is required" }, { status: 400 });
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:invoice:create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await prefillInvoiceFromSo(tenant.id, soId);
  return NextResponse.json({ data });
});

