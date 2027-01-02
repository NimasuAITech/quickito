import Link from "next/link";
import { StatCard, SectionCard } from "@nimasu/ui";
import { Building2, Package, Users, Warehouse, ArrowRight, FileText, ClipboardList } from "lucide-react";
import type { TenantContext } from "@nimasu/types";
import type { QkSetupSummary } from "../dashboard";
import { AIInsightBanner } from "./ai-insight-banner";

export function QuickitoDashboard({
  tenant,
  userName,
  tenantRole = "member",
  isAdmin,
  summary,
  insights,
}: {
  tenant: TenantContext;
  userName: string;
  tenantRole?: string;
  isAdmin: boolean;
  summary: QkSetupSummary;
  insights?: React.ReactNode;
}) {
  const now = new Date();

  const checklist = [
    { label: "Complete your company profile", done: summary.hasCompanyProfile, href: "/dashboard/settings/company" },
    { label: "Add your GSTIN for tax documents", done: summary.hasGstin, href: "/dashboard/settings/company" },
    { label: "Set up item master", done: summary.itemCount > 0, href: "/dashboard/settings/company" },
    { label: "Add customers & suppliers", done: summary.partyCount > 0, href: "/dashboard/settings/company" },
    { label: "Configure warehouses", done: summary.warehouseCount > 0, href: "/dashboard/settings/company" },
  ];

  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <div className="max-w-7xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Welcome to {tenant.name}</h1>
        <p className="text-muted-foreground mt-1">
          {now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          {" · "}Manufacturing Resource Planner
        </p>
      </div>

      <AIInsightBanner
        moduleKey="home"
        snapshot={{
          tenantRole,
          hasCompanyProfile: summary.hasCompanyProfile,
          hasGstin: summary.hasGstin,
          itemCount: summary.itemCount,
          partyCount: summary.partyCount,
          warehouseCount: summary.warehouseCount,
        }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Items" value={summary.itemCount} icon={Package} accent="indigo" description="Item master" />
        <StatCard label="Parties" value={summary.partyCount} icon={Users} accent="sky" description="Customers & suppliers" />
        <StatCard label="Warehouses" value={summary.warehouseCount} icon={Warehouse} accent="emerald" description="Stock locations" />
        <StatCard label="Active Modules" value={tenant.activeModules.length} icon={ClipboardList} accent="amber" description="Installed & enabled" />
      </div>

      {insights}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title={`Setup checklist · ${doneCount}/${checklist.length}`} icon={Building2}>
          <div className="space-y-2">
            {checklist.map((step) => (
              <Link
                key={step.label}
                href={step.href}
                className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-accent transition-colors group"
              >
                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${step.done ? "bg-emerald-500 border-emerald-500" : "border-border"}`}>
                  {step.done && (
                    <svg className="h-2.5 w-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <span className={`text-sm flex-1 ${step.done ? "line-through text-muted-foreground" : "text-foreground"}`}>{step.label}</span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
            ))}
          </div>
        </SectionCard>

        <div className="rounded-2xl bg-brand-gradient p-5 text-white shadow-soft-lg">
          <div className="flex items-center gap-3 mb-4">
            <FileText className="h-5 w-5" />
            <h2 className="font-semibold">Your workspace</h2>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-white/80">Company</span>
              <span className="text-sm font-medium truncate max-w-[12rem]">{tenant.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-white/80">Signed in as</span>
              <span className="text-sm font-medium truncate max-w-[10rem]">{userName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-white/80">Tenant status</span>
              <span className="text-sm font-medium capitalize">{tenant.status}</span>
            </div>
            {isAdmin && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-white/80">Slug</span>
                <span className="text-sm font-medium font-mono">{tenant.slug}</span>
              </div>
            )}
          </div>
          <Link
            href="/dashboard/settings/company"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/15 px-3 py-2 text-sm font-medium hover:bg-white/25 transition-colors"
          >
            <Building2 className="h-4 w-4" /> Manage company profile
          </Link>
        </div>
      </div>
    </div>
  );
}

