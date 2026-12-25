import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";

export default async function GeneralSettingsPage() {
  const [tenant, session] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  const isAdmin =
    session.tenantUser.tenantRole === "owner" ||
    session.tenantUser.tenantRole === "admin";

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-medium text-foreground mb-6">General</h2>

      <form className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Organization name
          </label>
          <input
            type="text"
            defaultValue={tenant.name}
            className="w-full border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            URL slug
            {!isAdmin && (
              <span className="ml-2 text-xs text-muted-foreground">(admin only)</span>
            )}
          </label>
          <div className="flex items-center border border-border rounded-lg overflow-hidden">
            <span className="px-3 py-2 bg-muted text-muted-foreground text-sm border-r border-border">
              platform.com/
            </span>
            <input
              type="text"
              defaultValue={tenant.slug}
              readOnly={!isAdmin}
              className="flex-1 px-3 py-2 text-sm bg-background text-foreground focus:outline-none disabled:opacity-60 read-only:bg-muted read-only:text-muted-foreground read-only:cursor-not-allowed"
            />
          </div>
        </div>

        {isAdmin && (
          <button
            type="submit"
            className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            Save changes
          </button>
        )}
      </form>
    </div>
  );
}

