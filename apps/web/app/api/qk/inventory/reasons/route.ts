import { NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listMovementReasons } from "@nimasu/qk-inventory";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:inventory:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await listMovementReasons(tenant.id);
  return NextResponse.json({ data });
});

