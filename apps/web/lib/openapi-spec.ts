import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export function isInternalDocsAllowed(): boolean {
  if (process.env.VERCEL_ENV === "production") return false;
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_INTERNAL_API_DOCS !== "true") {
    return false;
  }
  return true;
}

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

function inferTag(apiPath: string): string {
  if (apiPath.startsWith("/api/auth") || apiPath.startsWith("/api/qk/auth")) return "Auth";
  if (apiPath.startsWith("/api/qk/enquiries") || apiPath.startsWith("/api/qk/followups")) return "Enquiries & Follow-ups";
  if (apiPath.startsWith("/api/qk/quotations")) return "Quotations";
  if (apiPath.startsWith("/api/qk/sales-orders") || apiPath.startsWith("/api/qk/billable-so")) return "Sales Orders";
  if (apiPath.startsWith("/api/qk/inventory")) return "Inventory & Warehouse";
  if (apiPath.startsWith("/api/qk/bom")) return "BoM & Engineering";
  if (apiPath.startsWith("/api/qk/purchase")) return "Procurement";
  if (
    apiPath.startsWith("/api/qk/invoices") ||
    apiPath.startsWith("/api/qk/deliveries") ||
    apiPath.startsWith("/api/qk/dispatches") ||
    apiPath.startsWith("/api/qk/billing")
  ) {
    return "Billing & Dispatch";
  }
  if (apiPath.startsWith("/api/qk/compliance")) return "GST Compliance";
  if (apiPath.startsWith("/api/qk/settings") || apiPath.startsWith("/api/v1/settings") || apiPath.startsWith("/api/quickito")) {
    return "Settings & Company";
  }
  if (apiPath.startsWith("/api/qk/members")) return "Members";
  if (apiPath.startsWith("/api/ai")) return "AI Gateway";
  if (apiPath.startsWith("/api/files")) return "Files";
  if (apiPath.startsWith("/api/admin") || apiPath.startsWith("/api/tenants") || apiPath.startsWith("/api/v1/modules")) {
    return "Platform & Tenants";
  }
  return "System";
}

function walkRoutes(dir: string, baseRoute: string, out: { routePath: string; filePath: string }[]) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      const segment = entry.startsWith("[...") && entry.endsWith("]")
        ? `{${entry.slice(4, -1)}}`
        : entry.startsWith("[") && entry.endsWith("]")
        ? `{${entry.slice(1, -1)}}`
        : entry;
      walkRoutes(full, `${baseRoute}/${segment}`, out);
    } else if (entry === "route.ts") {
      if (!baseRoute.startsWith("/api/internal")) {
        out.push({ routePath: baseRoute, filePath: full });
      }
    }
  }
}

export function buildOpenApiSpec(serverOrigin?: string) {
  const apiRoot = join(process.cwd(), "app", "api");
  const files: { routePath: string; filePath: string }[] = [];
  try {
    walkRoutes(apiRoot, "/api", files);
  } catch {
    // Fallback if cwd is repo root rather than apps/web
    try {
      walkRoutes(join(process.cwd(), "apps", "web", "app", "api"), "/api", files);
    } catch {
      // ignore
    }
  }
  files.sort((a, b) => a.routePath.localeCompare(b.routePath));

  const paths: Record<string, Record<string, unknown>> = {};

  for (const { routePath, filePath } of files) {
    const src = readFileSync(filePath, "utf8");
    const methods = HTTP_METHODS.filter((m) =>
      new RegExp(`export\\s+(?:const|async\\s+function|function)\\s+${m}\\b`).test(src)
    );
    if (methods.length === 0) continue;

    const params = Array.from(routePath.matchAll(/\{([^}]+)\}/g)).map((m) => ({
      name: m[1]!,
      in: "path",
      required: true,
      schema: { type: "string" },
    }));

    const tag = inferTag(routePath);
    const ops: Record<string, unknown> = {};

    for (const method of methods) {
      const lower = method.toLowerCase();
      ops[lower] = {
        tags: [tag],
        summary: `${method} ${routePath}`,
        ...(params.length > 0 ? { parameters: params } : {}),
        ...(method === "POST" || method === "PATCH" || method === "PUT"
          ? {
              requestBody: {
                required: false,
                content: {
                  "application/json": {
                    schema: { type: "object", additionalProperties: true },
                  },
                },
              },
            }
          : {}),
        responses: {
          "200": { description: "Success" },
          "400": { description: "Bad request" },
          "401": { description: "Unauthorized" },
          "403": { description: "Forbidden" },
        },
      };
    }

    paths[routePath] = ops;
  }

  return {
    openapi: "3.0.3",
    info: {
      title: "Quickito Internal API Documentation",
      version: "1.0.0",
      description:
        "Internal-only Swagger/OpenAPI reference for Quickito ERP endpoints. Disabled in live/production environments.",
    },
    servers: serverOrigin ? [{ url: serverOrigin }] : [{ url: "/" }],
    paths,
  };
}
