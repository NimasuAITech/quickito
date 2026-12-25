import { requireTenantContext } from "@/lib/tenant";
import { getBranding } from "@nimasu/platform-branding";

export default async function BrandingSettingsPage() {
  const tenant = await requireTenantContext();
  const branding = await getBranding(tenant.id);

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-medium text-foreground mb-6">Branding</h2>

      <form action="/api/v1/settings/branding" method="post" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Primary color
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                name="primaryColor"
                defaultValue={branding?.primaryColor ?? "#3b82f6"}
                className="h-9 w-16 rounded border border-border cursor-pointer"
              />
              <input
                type="text"
                defaultValue={branding?.primaryColor ?? "#3b82f6"}
                className="flex-1 border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Accent color
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                name="accentColor"
                defaultValue={branding?.accentColor ?? "#8b5cf6"}
                className="h-9 w-16 rounded border border-border cursor-pointer"
              />
              <input
                type="text"
                defaultValue={branding?.accentColor ?? "#8b5cf6"}
                className="flex-1 border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Font family
          </label>
          <select
            name="fontFamily"
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            defaultValue={branding?.fontFamily ?? "Inter"}
          >
            <option value="Inter">Inter</option>
            <option value="Roboto">Roboto</option>
            <option value="Lato">Lato</option>
            <option value="Open Sans">Open Sans</option>
            <option value="Poppins">Poppins</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Email from name
          </label>
          <input
            type="text"
            name="emailFromName"
            defaultValue={branding?.emailFromName ?? tenant.name}
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <button
          type="submit"
          className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          Save branding
        </button>
      </form>
    </div>
  );
}

