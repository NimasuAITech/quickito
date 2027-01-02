import { notFound } from "next/navigation";
import { isInternalDocsAllowed } from "@/lib/openapi-spec";
import { SwaggerClient } from "./swagger-client";

export const dynamic = "force-dynamic";

export default function InternalApiDocsPage() {
  if (!isInternalDocsAllowed()) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <div className="border-b border-slate-200 bg-slate-50 px-6 py-4 flex items-center justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Internal Only · Non-Production
          </span>
          <h1 className="text-xl font-bold text-slate-900">Quickito API Reference (Swagger)</h1>
        </div>
        <a
          href="/api/internal/openapi.json"
          target="_blank"
          rel="noreferrer"
          className="text-xs font-mono text-emerald-700 hover:underline"
        >
          /api/internal/openapi.json
        </a>
      </div>
      <SwaggerClient />
    </div>
  );
}
