import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getGspCredentials, saveGspCredentials, testGspCredentials } from "@nimasu/qk-compliance";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async (_req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:compliance:manage-credentials")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const creds = await getGspCredentials(tenant.id);
  return NextResponse.json({ data: creds });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, "qk:compliance:manage-credentials")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const { irpUsername, password, gstin, provider, mode, clientId, clientSecret } = body;
  if (!irpUsername || !password || !gstin) {
    return NextResponse.json({ error: "irpUsername, password, and gstin are required" }, { status: 400 });
  }
  const saved = await saveGspCredentials(tenant.id, { irpUsername, password, gstin, provider, mode, clientId, clientSecret });
  return NextResponse.json({ data: saved });
});

