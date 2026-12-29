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
  ChevronDown,
  ShoppingCart,
  ShoppingBag,
  CheckCircle,
  PackageCheck,
  Layers,
  Workflow,
  Wrench,
  Truck,
  Receipt,
  X,
} from "lucide-react";
import { useState } from "react";
import { useMobileNav } from "./mobile-nav-context";
import { groupNavItems, NAV_GROUPS } from "../../lib/nav-groups";

const ICON_MAP: Record<string, React.ElementType> = {
  dashboard: LayoutDashboard,
  settings: Settings,
  modules: Package,
  package: Package,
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
  "file-text": FileText,
  receipt: Receipt,
  truck: Truck,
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

function NavItemLink({
  item,
  pathname,
  collapsed,
  readOnlyModules,
  allHrefs,
  nested = false,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
  readOnlyModules: string[];
  allHrefs: string[];
  nested?: boolean;
}) {
  const Icon = ICON_MAP[item.icon ?? ""] ?? LayoutDashboard;
  const exactMatch = pathname === item.href;
  const prefixMatch =
    item.href !== "/dashboard" &&
    pathname.startsWith(item.href + "/") &&
    !allHrefs.some(
      (h) =>
        h !== item.href &&
        h.startsWith(item.href + "/") &&
        pathname.startsWith(h)
    );
  const isActive = exactMatch || prefixMatch;
  const isReadOnly = readOnlyModules.includes(item.id);

  return (
    <li>
      <Link
        href={item.href}
        title={collapsed ? item.label : undefined}
        className={cn(
          "group flex items-center gap-2.5 min-h-[34px] rounded-[6px] border text-[12px] font-medium transition-all duration-150 whitespace-nowrap",
          collapsed ? "justify-center px-0" : nested ? "pl-3 pr-[9px] min-h-[31px] text-[11.5px]" : "px-[9px]",
          isActive
            ? "text-[#eafff7] border-[#6effca]/[0.11] bg-gradient-to-r from-[#27c28b]/20 to-[#27c28b]/[0.07] shadow-[inset_2px_0_#4fe0a9,0_7px_22px_rgba(0,0,0,0.1)]"
            : "border-transparent text-[#adbbb5] hover:bg-[#8fffd6]/[0.06] hover:border-[#8fffd6]/[0.06] hover:text-white hover:translate-x-[2px]"
        )}
      >
        <Icon
          className={cn(
            "shrink-0 transition-all",
            nested ? "h-[15px] w-[15px]" : "h-[17px] w-[17px]",
            isActive
              ? "text-[#65f0bb] drop-shadow-[0_0_5px_rgba(101,240,187,0.35)]"
              : "text-[#9cb0a7] group-hover:text-white"
          )}
        />
        {!collapsed && (
          <>
            <span className="flex-1 truncate">{item.label}</span>
            {isReadOnly && (
              <span
                className={cn(
                  "text-[9px] font-semibold px-1.5 py-0.5 rounded-full shrink-0",
                  isActive
                    ? "bg-white/15 text-[#eafff7]"
                    : "bg-white/5 text-[#8ea198]"
                )}
              >
                View only
              </span>
            )}
            {item.badge && (
              <span className="min-w-[18px] h-[18px] rounded-full grid place-items-center bg-[#88423a] text-[#ffd9d5] text-[9px] font-bold px-1 shrink-0">
                {item.badge}
              </span>
            )}
          </>
        )}
      </Link>
    </li>
  );
}

function SubMenuGroup({
  label,
  items,
  pathname,
  collapsed,
  readOnlyModules,
  allHrefs,
}: {
  label: string;
  items: NavItem[];
  pathname: string;
  collapsed: boolean;
  readOnlyModules: string[];
  allHrefs: string[];
}) {
  const hasActiveChild = items.some(
    (item) => pathname === item.href || pathname.startsWith(item.href + "/")
  );
  const [open, setOpen] = useState(true);
  const isOpen = open || hasActiveChild;

  if (collapsed) {
    return (
      <>
        {items.map((item) => (
          <NavItemLink
            key={item.id}
            item={item}
            pathname={pathname}
            collapsed={collapsed}
            readOnlyModules={readOnlyModules}
            allHrefs={allHrefs}
          />
        ))}
      </>
    );
  }

  return (
    <li className="pt-0.5">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={cn(
          "w-full flex items-center gap-2.5 min-h-[34px] rounded-[6px] px-[9px] text-[12px] font-medium transition-colors whitespace-nowrap",
          hasActiveChild ? "text-[#eafff7]" : "text-[#adbbb5] hover:bg-[#8fffd6]/[0.06] hover:text-white"
        )}
      >
        <Receipt className={cn("h-[17px] w-[17px] shrink-0", hasActiveChild ? "text-[#65f0bb]" : "text-[#9cb0a7]")} />
        <span className="flex-1 text-left truncate">{label}</span>
        <ChevronDown className={cn("h-3.5 w-3.5 text-[#73847c] transition-transform", isOpen ? "" : "-rotate-90")} />
      </button>
      {isOpen && (
        <ul className="mt-0.5 ml-[17px] pl-2 border-l border-[#6effca]/15 space-y-0.5">
          {items.map((item) => (
            <NavItemLink
              key={item.id}
              item={item}
              pathname={pathname}
              collapsed={false}
              readOnlyModules={readOnlyModules}
              allHrefs={allHrefs}
              nested
            />
          ))}
        </ul>
      )}
    </li>
  );
}

function NavList({ items, pathname, collapsed, readOnlyModules }: NavListProps) {
  const allHrefs = items.map((i) => i.href);

  // Group contiguous items sharing a `subMenu` label while preserving order.
  const entries: ({ type: "item"; item: NavItem } | { type: "submenu"; label: string; items: NavItem[] })[] = [];
  for (const item of items) {
    const subLabel = NAV_GROUPS[item.id]?.subMenu;
    if (subLabel) {
      const last = entries[entries.length - 1];
      if (last && last.type === "submenu" && last.label === subLabel) {
        last.items.push(item);
      } else {
        entries.push({ type: "submenu", label: subLabel, items: [item] });
      }
    } else {
      entries.push({ type: "item", item });
    }
  }

  return (
    <ul className="space-y-0.5">
      {entries.map((entry) =>
        entry.type === "submenu" ? (
          <SubMenuGroup
            key={`sub-${entry.label}`}
            label={entry.label}
            items={entry.items}
            pathname={pathname}
            collapsed={collapsed}
            readOnlyModules={readOnlyModules}
            allHrefs={allHrefs}
          />
        ) : (
          <NavItemLink
            key={entry.item.id}
            item={entry.item}
            pathname={pathname}
            collapsed={collapsed}
            readOnlyModules={readOnlyModules}
            allHrefs={allHrefs}
          />
        )
      )}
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
  const overviewItem = DEFAULT_NAV[0]!;
  const settingsItem = isAdmin ? DEFAULT_NAV[1] : undefined;
  // Grouped module items (keep overview pinned at top & settings pinned at bottom, matching the design)
  const groups = groupNavItems(navItems);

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
        "qk-sidebar text-[#c4d0ca] flex flex-col h-full shrink-0 overflow-hidden transition-[width] duration-200",
        isMobile ? "w-full" : isCollapsed ? "w-[60px]" : "w-[240px]"
      )}
    >
      {/* Mobile header with tenant info + close button */}
      {isMobile && (
        <div className="relative z-10 px-3.5 py-3.5 border-b border-[#2b3a34] flex items-center gap-2.5">
          <div className="qk-brand-mark w-8 h-8 flex items-center justify-center text-white font-bold text-sm shrink-0">
            {tenantName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-sm text-white truncate leading-none">{tenantName}</p>
            <p className="text-[11px] text-[#73847c] mt-0.5">{tenantSlug}</p>
          </div>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="ml-auto p-1 rounded-md text-[#adbbb5] hover:bg-white/10 hover:text-white transition-colors shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Nav — overview pinned on top, category-grouped modules below */}
      <nav
        className="relative z-10 flex-1 px-2.5 pt-3.5 pb-3 overflow-y-auto"
        onClick={() => isMobile && setOpen(false)}
      >
        <div className="flex items-center gap-1 mb-1">
          <div className="flex-1 min-w-0">
            <NavList
              items={[overviewItem]}
              pathname={pathname}
              collapsed={isCollapsed}
              readOnlyModules={readOnlyModules}
            />
          </div>
          {!isMobile && !isCollapsed && (
            <button
              onClick={toggleCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-md text-[#73847c] hover:bg-white/10 hover:text-white transition-colors shrink-0"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {!isMobile && isCollapsed && (
          <button
            onClick={toggleCollapsed}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="w-full h-7 mb-2 rounded-md grid place-items-center text-[#73847c] hover:bg-white/10 hover:text-white transition-colors"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}

        {groups.map((group) => (
          <div key={group.section} className="mt-3.5">
            <p
              className={cn(
                "text-[9px] font-bold uppercase tracking-[0.15em] pb-1.5 whitespace-nowrap",
                isCollapsed ? "text-center text-[#60716a] px-0" : "text-[#6f8d82] px-[9px]"
              )}
            >
              {isCollapsed ? "•••" : group.label}
            </p>
            <NavList
              items={group.items}
              pathname={pathname}
              collapsed={isCollapsed}
              readOnlyModules={readOnlyModules}
            />
          </div>
        ))}
      </nav>

      {/* Footer: Platform settings + operational dot */}
      <div className="relative z-10 border-t border-[#2b3a34] px-2.5 pt-2.5 pb-3">
        {settingsItem && (
          <div onClick={() => isMobile && setOpen(false)}>
            <NavList
              items={[settingsItem]}
              pathname={pathname}
              collapsed={isCollapsed}
              readOnlyModules={readOnlyModules}
            />
          </div>
        )}
        <div
          className={cn(
            "flex items-center gap-2 pt-2.5 text-[#72837b] text-[9.5px] whitespace-nowrap",
            isCollapsed ? "justify-center px-0" : "px-[9px]"
          )}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#35a872] shrink-0" />
          {!isCollapsed && <span className="truncate">All systems operational</span>}
        </div>
      </div>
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

