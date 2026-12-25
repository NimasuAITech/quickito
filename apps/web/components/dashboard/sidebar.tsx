"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem, TenantRole } from "@nimasu/types";
import { cn } from "../../lib/utils";
import {
  LayoutDashboard,
  Settings,
  Package,
  Users,
  BookOpen,
  ClipboardList,
  BarChart3,
  MessageSquare,
  Video,
  FileQuestion,
  FileText,
  CalendarClock,
  Boxes,
  History,
  ChevronRight,
  ChevronLeft,
  ShoppingCart,
  ShoppingBag,
  CheckCircle,
  PackageCheck,
  Layers,
  Workflow,
  Wrench,
  X,
} from "lucide-react";
import { useState } from "react";
import { useMobileNav } from "./mobile-nav-context";
import { groupNavItems } from "../../lib/nav-groups";

const ICON_MAP: Record<string, React.ElementType> = {
  dashboard: LayoutDashboard,
  settings: Settings,
  modules: Package,
  people: Users,
  courses: BookOpen,
  assignments: ClipboardList,
  reports: BarChart3,
  messaging: MessageSquare,
  live: Video,
  assessments: FileQuestion,
  clipboard: ClipboardList,
  "clipboard-list": ClipboardList,
  file: FileText,
  calendar: CalendarClock,
  boxes: Boxes,
  history: History,
  "shopping-cart": ShoppingCart,
  "shopping-bag": ShoppingBag,
  "check-circle": CheckCircle,
  "package-check": PackageCheck,
  layers: Layers,
  workflow: Workflow,
  wrench: Wrench,
};

const DEFAULT_NAV: NavItem[] = [
  { id: "dashboard", label: "Operations overview", href: "/dashboard", icon: "dashboard", requiredRole: "member" },
  { id: "settings", label: "Platform settings", href: "/dashboard/settings", icon: "settings", requiredRole: "admin" },
  { id: "modules", label: "Modules", href: "/dashboard/modules", icon: "modules", requiredRole: "admin" },
];

function setCollapsedCookie(collapsed: boolean) {
  document.cookie = `sidebar_collapsed=${collapsed}; max-age=31536000; path=/; SameSite=Lax`;
}

interface DashboardSidebarProps {
  tenantName: string;
  tenantSlug: string;
  navItems: NavItem[];
  tenantRole: TenantRole;
  /** Module ids the user can read but not write — rendered with a "View only" pill. */
  readOnlyModules?: string[];
  defaultCollapsed?: boolean;
}

interface NavListProps {
  items: NavItem[];
  pathname: string;
  collapsed: boolean;
  readOnlyModules: string[];
}

function NavList({ items, pathname, collapsed, readOnlyModules }: NavListProps) {
  // Build a set of all item href prefixes so a parent can't steal a child's highlight.
  const allHrefs = items.map((i) => i.href);

  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const Icon = ICON_MAP[item.icon ?? ""] ?? LayoutDashboard;
        const exactMatch = pathname === item.href;
        const prefixMatch =
          item.href !== "/dashboard" &&
          pathname.startsWith(item.href + "/") &&
          // Only match if no deeper sibling item also matches this path.
          !allHrefs.some(
            (h) =>
              h !== item.href &&
              h.startsWith(item.href + "/") &&
              pathname.startsWith(h)
          );
        const isActive = exactMatch || prefixMatch;
        const isReadOnly = readOnlyModules.includes(item.id);

        return (
          <li key={item.id}>
            <Link
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl text-sm transition-all duration-150",
                collapsed ? "justify-center px-2 py-2.5" : "px-3 py-2.5",
                isActive
                  ? "bg-sidebar-active text-sidebar-active-foreground font-medium shadow-sm"
                  : "text-sidebar-foreground hover:bg-sidebar-foreground/10"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform group-hover:scale-110",
                  isActive ? "text-sidebar-active-foreground" : ""
                )}
              />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {isReadOnly && (
                    <span
                      className={cn(
                        "text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0",
                        isActive
                          ? "bg-white/20 text-sidebar-active-foreground"
                          : "bg-white/5 text-sidebar-foreground/70"
                      )}
                    >
                      View only
                    </span>
                  )}
                  {item.badge && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-rose-500 text-white shrink-0">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

interface SidebarContentProps extends DashboardSidebarProps {
  /** In the mobile drawer the sidebar is never collapsed and shows a close button. */
  variant: "desktop" | "mobile";
}

function SidebarContent({
  tenantName,
  tenantSlug,
  navItems,
  tenantRole,
  readOnlyModules = [],
  defaultCollapsed = false,
  variant,
}: SidebarContentProps) {
  const pathname = usePathname();
  const { setOpen } = useMobileNav();
  const [collapsed, setCollapsed] = useState(variant === "mobile" ? false : defaultCollapsed);
  const isMobile = variant === "mobile";
  const isCollapsed = !isMobile && collapsed;

  const isAdmin = tenantRole === "owner" || tenantRole === "admin";
  const platformItems = DEFAULT_NAV.filter((i) => i.requiredRole !== "admin" || isAdmin);
  // Platform items + module items, grouped into category sections.
  const groups = groupNavItems([...platformItems, ...navItems]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      setCollapsedCookie(next);
      return next;
    });
  }

  return (
    <div
      className={cn(
        "bg-sidebar text-sidebar-foreground flex flex-col h-full shrink-0",
        isMobile ? "w-full" : "border-r border-sidebar-border transition-[width] duration-200",
        isCollapsed ? "w-16" : isMobile ? "" : "w-64"
      )}
    >
      {/* Tenant branding + collapse/close toggle */}
      <div
        className={cn(
          "py-4 border-b border-sidebar-border flex items-center gap-2",
          isCollapsed ? "px-2 justify-center" : "px-4"
        )}
      >
        <Link
          href="/dashboard"
          onClick={() => isMobile && setOpen(false)}
          className="flex items-center gap-3 group min-w-0"
        >
          <div className="w-8 h-8 bg-brand-gradient rounded-lg flex items-center justify-center text-white font-bold text-sm shadow-sm group-hover:shadow-md transition-shadow shrink-0">
            {tenantName.charAt(0).toUpperCase()}
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <p className="font-semibold text-sm text-sidebar-foreground truncate leading-none">
                {tenantName}
              </p>
              <p className="text-[11px] text-sidebar-foreground/60 mt-0.5">{tenantSlug}</p>
            </div>
          )}
        </Link>
        {isMobile ? (
          <button
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="ml-auto p-1 rounded-md text-sidebar-foreground hover:bg-sidebar-foreground/10 transition-colors shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !isCollapsed && (
            <button
              onClick={toggleCollapsed}
              aria-label="Collapse sidebar"
              className="ml-auto p-1 rounded-md text-sidebar-foreground hover:bg-sidebar-foreground/10 transition-colors shrink-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {isCollapsed && (
        <button
          onClick={toggleCollapsed}
          aria-label="Expand sidebar"
          className="mx-auto mt-2 p-1.5 rounded-md text-sidebar-foreground hover:bg-sidebar-foreground/10 transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}

      {/* Nav — category-grouped */}
      <nav
        className={cn("flex-1 py-3 overflow-y-auto", isCollapsed ? "px-2" : "px-3")}
        onClick={() => isMobile && setOpen(false)}
      >
        {groups.map((group) => (
          <div key={group.section} className="mb-5">
            {!isCollapsed && (
              <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/45">
                {group.label}
              </p>
            )}
            <NavList
              items={group.items}
              pathname={pathname}
              collapsed={isCollapsed}
              readOnlyModules={readOnlyModules}
            />
          </div>
        ))}
      </nav>

      {/* Footer */}
      {!isCollapsed && (
        <div className="px-4 py-3 border-t border-sidebar-border">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <p className="text-xs text-sidebar-foreground/70 truncate">All systems operational</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function DashboardSidebar(props: DashboardSidebarProps) {
  const { open, setOpen } = useMobileNav();

  return (
    <>
      {/* Desktop: fixed aside, hidden on small screens */}
      <div className="hidden md:flex">
        <SidebarContent {...props} variant="desktop" />
      </div>

      {/* Mobile: slide-in drawer + backdrop */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] shadow-xl">
            <SidebarContent {...props} variant="mobile" />
          </div>
        </div>
      )}
    </>
  );
}

