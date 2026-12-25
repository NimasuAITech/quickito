import { type NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "../../../../../lib/tenant";
import { installModule } from "@nimasu/core-registry";

export async function POST(req: NextRequest) {
  try {
    const tenant = await requireTenantContext();
    const body = await req.formData();
    const moduleId = body.get("moduleId") as string;

    if (!moduleId) {
      return NextResponse.json({ error: "moduleId required" }, { status: 400 });
    }

    // TODO: get actual user ID from session
    await installModule(tenant.id, moduleId, "system");

    return NextResponse.redirect(new URL("/dashboard/modules", req.url));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

