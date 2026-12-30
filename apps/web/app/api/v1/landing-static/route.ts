import { NextRequest, NextResponse } from "next/server";
import { getTenantContext } from "@/lib/tenant";
import { db, tenants } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import type { StaticLandingConfig } from "../settings/landing/route";

function contentTypeFor(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html; charset=utf-8";
  if (lower.endsWith(".css")) return "text/css; charset=utf-8";
  if (lower.endsWith(".js")) return "application/javascript; charset=utf-8";
  if (lower.endsWith(".svg")) return "image/svg+xml; charset=utf-8";
  return "text/plain; charset=utf-8";
}

function rewriteHtmlAssets(html: string, files: Record<string, string>): string {
  let out = html;
  for (const name of Object.keys(files)) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const attrRe = new RegExp(`(href|src)=["'](\\.\\/)?${escaped}["']`, "gi");
    out = out.replace(attrRe, `$1="/api/v1/landing-static?file=${encodeURIComponent(name)}"`);
  }
  return out;
}

export async function GET(req: NextRequest) {
  const tenant = await getTenantContext();
  if (!tenant) {
    return new NextResponse("Tenant not found", { status: 404 });
  }

  const row = await db.query.tenants.findFirst({ where: eq(tenants.id, tenant.id) });
  const meta = (row?.metadata ?? {}) as Record<string, unknown>;
  const staticLanding = meta.staticLanding as StaticLandingConfig | undefined;

  if (!staticLanding?.files) {
    return new NextResponse("No static landing pages configured", { status: 404 });
  }

  const requested = req.nextUrl.searchParams.get("file") || staticLanding.entry || "index.html";
  const content = staticLanding.files[requested];
  if (content == null) {
    return new NextResponse(`File "${requested}" not found`, { status: 404 });
  }

  const isHtml = /\.html?$/i.test(requested);
  const body = isHtml ? rewriteHtmlAssets(content, staticLanding.files) : content;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": contentTypeFor(requested),
      "Cache-Control": "no-store",
    },
  });
}
