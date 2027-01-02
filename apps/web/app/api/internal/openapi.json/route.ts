import { NextRequest, NextResponse } from "next/server";
import { buildOpenApiSpec, isInternalDocsAllowed } from "@/lib/openapi-spec";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isInternalDocsAllowed()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const spec = buildOpenApiSpec(req.nextUrl.origin);
  return NextResponse.json(spec);
}
