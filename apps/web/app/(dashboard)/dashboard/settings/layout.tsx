"use client";

import type { Metadata } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { verticalSettingsTabs } from "@/lib/vertical-settings-tabs";
import { useAiGatewayEnabled } from "@nimasu/qk-shared/ui-kit";
import { cn } from "@/lib/utils";

const BASE_TABS = [
  { label: "General", href: "/dashboard/settings" },
  { label: "Branding", href: "/dashboard/settings/branding" },
  { label: "Landing Page", href: "/dashboard/settings/landing" },
];

const TRAILING_TABS = [
  { label: "Members", href: "/dashboard/settings/members" },
  { label: "Billing & Plan", href: "/dashboard/settings/billing" },
  { label: "Audit Logs", href: "/dashboard/settings/audit" },
  { label: "Usage", href: "/dashboard/settings/usage" },
];

function SettingsTabs() {
  const pathname = usePathname();
  const aiGatewayEnabled = useAiGatewayEnabled();
  const tabs = [
    ...BASE_TABS,
    ...(aiGatewayEnabled ? [{ label: "AI Gateway", href: "/dashboard/settings/ai" }] : []),
    ...verticalSettingsTabs,
    ...TRAILING_TABS,
  ];

  return (
    <div className="flex gap-1 border-b border-border mb-8 overflow-x-auto">
      {tabs.map((tab) => {
        const isActive =
          tab.href === "/dashboard/settings"
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(tab.href + "/");
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="qk-settings-scope p-4 md:p-6 max-w-5xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-foreground mb-5">Settings</h1>
      <SettingsTabs />
      {children}
    </div>
  );
}

