import { requireTenantContext } from "@/lib/tenant";
import { getLandingConfig } from "@nimasu/platform-landing-page";
import { db, tenants } from "@nimasu/db-core";
import { eq } from "drizzle-orm";
import type { StaticLandingConfig } from "@/app/api/v1/settings/landing/route";

export default async function LandingSettingsPage() {
  const tenant = await requireTenantContext();
  const [config, tenantRow] = await Promise.all([
    getLandingConfig(tenant.id),
    db.query.tenants.findFirst({ where: eq(tenants.id, tenant.id) }),
  ]);

  const meta = (tenantRow?.metadata ?? {}) as Record<string, unknown>;
  const staticLanding = (meta.staticLanding as StaticLandingConfig | undefined) ?? {
    enabled: false,
    entry: "index.html",
    files: {},
  };
  const fileNames = Object.keys(staticLanding.files ?? {});

  return (
    <div className="max-w-3xl">
      <h2 className="text-lg font-medium text-foreground mb-6">Landing Page</h2>

      <form action="/api/v1/settings/landing" method="post" encType="multipart/form-data" className="rounded-xl border border-border bg-card p-5 space-y-5">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Headline
          </label>
          <input
            type="text"
            name="headline"
            defaultValue={config?.headline ?? ""}
            placeholder="e.g. The smart factory for growing teams"
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Tagline
          </label>
          <input
            type="text"
            name="tagline"
            defaultValue={config?.tagline ?? ""}
            placeholder="One-line description of your product"
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            About / body text
          </label>
          <textarea
            name="bodyText"
            rows={5}
            defaultValue={config?.bodyText ?? ""}
            placeholder="Describe what your team does, what you offer, etc."
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-y"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              CTA button label
            </label>
            <input
              type="text"
              name="ctaLabel"
              defaultValue={config?.ctaLabel ?? ""}
              placeholder="Sign in to your account"
              className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              CTA link URL
            </label>
            <input
              type="text"
              name="ctaHref"
              defaultValue={config?.ctaHref ?? ""}
              placeholder="/sign-in"
              className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>

        {/* Static Multi-HTML Site Upload */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Static Multi-HTML Landing Site</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Upload one or more HTML, CSS, JS, or SVG files (e.g. <code className="font-mono">index.html</code>,{" "}
              <code className="font-mono">about.html</code>, <code className="font-mono">styles.css</code>). Relative links between uploaded pages work automatically.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="staticEnabled"
              name="staticEnabled"
              value="true"
              defaultChecked={staticLanding.enabled}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <label htmlFor="staticEnabled" className="text-sm font-medium text-foreground">
              Render uploaded static multi-HTML site instead of default template
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                Upload HTML / CSS / JS files
              </label>
              <input
                type="file"
                name="staticFiles"
                multiple
                accept=".html,.htm,.css,.js,.svg"
                className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-border file:bg-background file:text-xs file:font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                Entry HTML page
              </label>
              <input
                type="text"
                name="staticEntry"
                defaultValue={staticLanding.entry || "index.html"}
                placeholder="index.html"
                className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {fileNames.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-muted-foreground">
                Uploaded files ({fileNames.length}):
              </p>
              <div className="flex flex-wrap gap-2">
                {fileNames.map((f) => (
                  <a
                    key={f}
                    href={`/api/v1/landing-static?file=${encodeURIComponent(f)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-mono text-primary hover:underline"
                  >
                    {f}
                  </a>
                ))}
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-rose-600 pt-1 cursor-pointer">
                <input type="checkbox" name="clearStaticFiles" value="true" className="h-3.5 w-3.5" />
                Clear existing uploaded files on save
              </label>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="published"
            name="published"
            value="true"
            defaultChecked={config?.published ?? false}
            className="h-4 w-4 rounded border-border accent-primary"
          />
          <label htmlFor="published" className="text-sm text-foreground">
            Publish landing page (visible to unauthenticated visitors)
          </label>
        </div>

        <div className="flex justify-end pt-4 border-t border-border">
          <button
            type="submit"
            className="qk-btn-primary h-9 px-4 rounded-lg text-xs font-semibold"
          >
            Save landing page
          </button>
        </div>
      </form>
    </div>
  );
}
