import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { testGspCredentials } from "@nimasu/qk-compliance";
import { withApiGuard } from "@/lib/api-handler";

export const POST = withApiGuard(async (_req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:compliance:manage-credentials")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const result = await testGspCredentials(tenant.id);
  return NextResponse.json({ data: result });
});

