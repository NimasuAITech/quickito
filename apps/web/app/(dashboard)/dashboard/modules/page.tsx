import { requireTenantContext } from "@/lib/tenant";
import { getAllManifests } from "@nimasu/core-registry";
import type { Metadata } from "next";
import {
  Package,
  BookOpen,
  Users,
  ClipboardList,
  BarChart3,
  MessageSquare,
  Video,
  FileQuestion,
  CheckCircle2,
  Info,
} from "lucide-react";

export const metadata: Metadata = { title: "Modules" };

const MODULE_ICONS: Record<string, React.ElementType> = {
  "edu-courses": BookOpen,
  "edu-people": Users,
  "edu-assignments": ClipboardList,
  "edu-reports": BarChart3,
  "edu-messaging": MessageSquare,
  "edu-live": Video,
  "edu-assessments": FileQuestion,
};

const MODULE_COLORS: Record<string, { color: string; bg: string }> = {
  "edu-courses": { color: "#10b981", bg: "#ecfdf5" },
  "edu-people": { color: "#0ea5e9", bg: "#e0f2fe" },
  "edu-assignments": { color: "#f59e0b", bg: "#fffbeb" },
  "edu-reports": { color: "#6366f1", bg: "#eef2ff" },
  "edu-messaging": { color: "#8b5cf6", bg: "#f5f3ff" },
  "edu-live": { color: "#ef4444", bg: "#fef2f2" },
  "edu-assessments": { color: "#06b6d4", bg: "#ecfeff" },
};

export default async function ModulesPage() {
  const tenant = await requireTenantContext();
  const allManifests = getAllManifests();
  const activeModuleIds = new Set(tenant.activeModules);

  const platformModules = allManifests.filter((m) => m.category === "platform");
  const verticalModules = allManifests.filter((m) => m.category === "vertical");

  function ModuleCard({ manifest }: { manifest: (typeof allManifests)[0] }) {
    const isActive = activeModuleIds.has(manifest.id);
    const Icon = MODULE_ICONS[manifest.id] ?? Package;
    const styling = MODULE_COLORS[manifest.id] ?? { color: "#6366f1", bg: "#eef2ff" };

    return (
      <div className="relative rounded-xl border border-border/50 bg-card p-5">
        {isActive && (
          <div className="absolute top-4 right-4">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
        )}
        <div className="flex items-start gap-4">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: styling.bg }}
          >
            <Icon className="h-5 w-5" style={{ color: styling.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <h3 className="font-semibold text-foreground text-sm">{manifest.name}</h3>
              <span className="text-[10px] px-1.5 py-0.5 bg-secondary text-muted-foreground rounded capitalize font-medium">
                {manifest.category}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-1">v{manifest.version}</p>
            {manifest.dependsOn && manifest.dependsOn.length > 0 && (
              <p className="text-xs text-muted-foreground">
                <span className="text-muted-foreground/60">Requires:</span>{" "}
                {manifest.dependsOn.join(", ")}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-border/50">
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
              isActive
                ? "bg-emerald-50 text-emerald-700"
                : "bg-secondary text-muted-foreground"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
            {isActive ? "Active" : "Inactive"}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Modules</h1>
        <p className="text-muted-foreground mt-1">
          Features installed on your organization.
        </p>
      </div>

      <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-50 border border-blue-100 mb-6">
        <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
        <p className="text-sm text-blue-700">
          Module installation and configuration is managed by your platform administrator.
          Contact them to enable or disable features for your organization.
        </p>
      </div>

      {platformModules.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Platform Modules
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {platformModules.map((manifest) => (
              <ModuleCard key={manifest.id} manifest={manifest} />
            ))}
          </div>
        </section>
      )}

      {verticalModules.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Education Modules
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {verticalModules.map((manifest) => (
              <ModuleCard key={manifest.id} manifest={manifest} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

