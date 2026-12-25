import { requireTenantContext } from "@/lib/tenant";
import { getLandingConfig } from "@nimasu/platform-landing-page";

export default async function LandingSettingsPage() {
  const tenant = await requireTenantContext();
  const config = await getLandingConfig(tenant.id);

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-medium text-foreground mb-6">Landing Page</h2>

      <form action="/api/v1/settings/landing" method="post" className="space-y-6">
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

        <button
          type="submit"
          className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          Save landing page
        </button>
      </form>
    </div>
  );
}

