import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { getSignedUrl } from "@nimasu/platform-file-service";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const [tenant] = await Promise.all([requireTenantContext(), requireSession()]);
    const { id } = await params;

    const url = await getSignedUrl(id, tenant.id);
    const expiresAt = new Date(Date.now() + 3600 * 1000).toISOString();

    return NextResponse.json({ url, expiresAt });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed";
    const status = message === "Unauthorized" ? 401 : message.startsWith("Forbidden") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

