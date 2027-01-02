"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  Menu,
  Search,
  HelpCircle,
  Bell,
  ChevronRight,
  ChevronDown,
  UserCircle,
  LogOut,
} from "lucide-react";
import { ThemeToggle } from "@nimasu/ui";
import type { NavItem } from "@nimasu/types";
import { authClient } from "@nimasu/auth/client";
import { useMobileNav } from "./mobile-nav-context";
import { CommandPalette } from "./command-palette";
import { SupportModal } from "./support-modal";

interface BrandBarProps {
  navItems: NavItem[];
  userName: string;
  userEmail: string;
  tenantName?: string;
  logoUrl?: string | null;
  defaultWarehouseName?: string | null;
  defaultWarehouseLocation?: string | null;
  supportEnabled?: boolean;
}

interface NotificationItem {
  id: string;
  category: string;
  title: string;
  detail: string;
  href: string;
  tone: "warning" | "info";
}

export function BrandBar({
  navItems,
  userName,
  userEmail,
  tenantName,
  logoUrl,
  defaultWarehouseName,
  defaultWarehouseLocation,
  supportEnabled = false,
}: BrandBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { setOpen: setMobileNavOpen } = useMobileNav();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [clearedIds, setClearedIds] = useState<Set<string>>(new Set());
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(() => {
    fetch("/api/qk/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.data?.items) {
          setNotifications(json.data.items);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Re-fetch notifications on navigation (e.g. after approving/finalising) or custom refresh event
  useEffect(() => {
    fetchNotifications();
  }, [pathname, fetchNotifications]);

  useEffect(() => {
    const onRefresh = () => fetchNotifications();
    window.addEventListener("qk:notifications-refresh", onRefresh);
    return () => window.removeEventListener("qk:notifications-refresh", onRefresh);
  }, [fetchNotifications]);

  const visibleNotifications = notifications.filter((n) => !clearedIds.has(n.id));

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await Promise.allSettled([
        fetch("/api/qk/auth/sign-out", { method: "POST" }),
        authClient.signOut(),
      ]);
    } finally {
      window.location.assign("/sign-in");
    }
  }

  const initials = userName
    ? userName.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : "?";

  return (
    <header className="qk-topbar h-16 flex items-center justify-between px-3 md:px-[18px] gap-3 shrink-0 relative z-20">
      {/* Left: mobile menu + brand lockup */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open menu"
          className="md:hidden w-[34px] h-[34px] rounded-[7px] flex items-center justify-center text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors shrink-0"
        >
          <Menu className="h-[18px] w-[18px]" />
        </button>

        <Link
          href="/?landing=1"
          target="_blank"
          rel="noopener noreferrer"
          title="Open landing page"
          className="flex items-center gap-2.5 shrink-0 group"
        >
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={tenantName ?? "Company"}
              className="w-[30px] h-[30px] rounded-md object-contain shrink-0"
            />
          ) : (
            <img
              src="/assets/quickito-logo.svg"
              alt={tenantName ?? "Quickito"}
              className="w-[30px] h-[30px] object-contain shrink-0"
            />
          )}
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-[15px] font-extrabold tracking-[-0.03em] text-foreground max-w-[14rem] truncate">
              {tenantName ?? "Quickito"}
            </span>
            {(defaultWarehouseLocation || defaultWarehouseName) && (
              <span className="hidden lg:inline-flex text-[11px] font-semibold text-[#08775b] dark:text-emerald-300 bg-gradient-to-r from-[#e0f8ef] to-[#ecf8ff] dark:from-emerald-500/20 dark:to-sky-500/15 border border-[#08775b]/15 dark:border-emerald-400/20 rounded px-2 py-[3px] leading-none max-w-[12rem] truncate">
                {defaultWarehouseLocation || defaultWarehouseName}
              </span>
            )}
            <ChevronRight className="hidden lg:block h-3.5 w-3.5 text-muted-foreground/70 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>
      </div>

      {/* Center: ⌘K global search */}
      <button
        type="button"
        onClick={() => setCmdOpen(true)}
        aria-label="Search"
        className="ml-auto md:ml-0 flex items-center gap-2.5 rounded-[10px] border border-[#1d483a]/[0.13] dark:border-border bg-white/75 dark:bg-card/70 hover:border-[#08775b]/35 hover:shadow-[0_6px_20px_rgba(26,55,46,0.08)] hover:-translate-y-px shadow-[inset_0_1px_rgba(255,255,255,0.8),0_4px_15px_rgba(26,55,46,0.04)] transition-all duration-200 h-[38px] px-3 text-[13px] text-[#7a8681] dark:text-muted-foreground md:flex-1 md:max-w-[410px]"
      >
        <Search className="h-4 w-4 shrink-0 text-[#8a948f]" />
        <span className="hidden md:inline flex-1 text-left truncate">
          Search orders, parts, customers…
        </span>
        <kbd className="font-kbd hidden md:inline-flex items-center gap-0.5 rounded-[5px] border border-[#dfe4e1] border-b-[#cbd2ce] dark:border-border bg-white dark:bg-background px-1.5 py-0.5 text-[10px] font-medium text-[#68736e] dark:text-muted-foreground shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
          ⌘ K
        </kbd>
      </button>

      {/* Right controls */}
      <div className="flex items-center justify-end gap-2 md:gap-2.5 shrink-0">
        <Link
          href="/dashboard/settings#warehouses"
          title="Configure warehouses & stores"
          className="hidden lg:flex items-center gap-2 rounded-full border border-[#165642]/10 dark:border-emerald-400/20 bg-[#ecf6f2]/80 dark:bg-emerald-500/10 hover:bg-[#dff1ea] dark:hover:bg-emerald-500/20 px-3 py-1.5 mr-1 text-[12px] font-semibold text-[#3e4944] dark:text-emerald-100 transition-colors"
        >
          <span className="qk-site-dot h-[7px] w-[7px] rounded-full shrink-0" />
          <span className="truncate max-w-[11rem]">{defaultWarehouseName ?? "Main Store"}</span>
          <ChevronRight className="h-3 w-3 text-muted-foreground/70 shrink-0" />
        </Link>

        <ThemeToggle />

        {supportEnabled && (
          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            aria-label="Help & Support"
            title="Help & Support"
            className="w-9 h-9 rounded-lg hidden sm:grid place-items-center text-[#59645f] dark:text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors"
          >
            <HelpCircle className="h-[18px] w-[18px]" />
          </button>
        )}

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              if (next) fetchNotifications();
            }}
            aria-label={`Notifications (${visibleNotifications.length} pending)`}
            className="relative w-9 h-9 rounded-lg grid place-items-center text-[#59645f] dark:text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors"
          >
            <Bell className="h-[18px] w-[18px]" />
            {visibleNotifications.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#d84f4f] text-white text-[9px] font-bold grid place-items-center border border-white dark:border-card">
                {visibleNotifications.length > 9 ? "9+" : visibleNotifications.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-border bg-card shadow-lg z-50 overflow-hidden">
              <div className="px-3.5 py-2.5 border-b border-border flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">Action items &amp; approvals</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold text-muted-foreground">
                    {visibleNotifications.length} pending
                  </span>
                  {visibleNotifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setClearedIds(new Set(notifications.map((n) => n.id)))}
                      className="text-[10px] font-semibold text-primary hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
                {visibleNotifications.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                    All caught up — no pending notifications.
                  </p>
                ) : (
                  visibleNotifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        router.push(item.href);
                      }}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-accent/60 transition-colors flex items-start gap-2.5"
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                          item.tone === "warning" ? "bg-amber-500" : "bg-primary"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            {item.category}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-foreground truncate mt-0.5">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {item.detail}
                        </p>
                      </div>
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-1" />
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User menu */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-1.5 rounded-full pl-1 pr-1.5 py-0.5 hover:bg-muted/60 transition-colors"
          >
            <div className="w-[31px] h-[31px] rounded-full bg-gradient-to-br from-[#d5eee4] to-[#e8f2ee] dark:from-emerald-500/25 dark:to-emerald-700/20 border border-[#09694f]/[0.14] dark:border-emerald-400/25 shadow-[0_3px_10px_rgba(17,69,52,0.1)] flex items-center justify-center text-[11px] font-bold text-[#245f49] dark:text-emerald-200">
              {initials}
            </div>
            <ChevronDown
              className={`h-3.5 w-3.5 text-muted-foreground transition-transform hidden sm:block ${
                menuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-56 rounded-xl border border-border bg-card shadow-lg z-50 overflow-hidden">
              <div className="px-3 py-2.5 border-b border-border">
                <p className="text-sm font-medium text-foreground truncate">{userName}</p>
                <p className="text-xs text-muted-foreground truncate">{userEmail}</p>
              </div>
              <div className="py-1">
                <Link
                  href="/dashboard/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                >
                  <UserCircle className="h-4 w-4 text-muted-foreground" />
                  My Profile
                </Link>
              </div>
              <div className="py-1 border-t border-border">
                <button
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? "Signing out…" : "Sign out"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <CommandPalette navItems={navItems} open={cmdOpen} onOpenChange={setCmdOpen} />
      {supportEnabled && (
        <SupportModal open={supportOpen} onClose={() => setSupportOpen(false)} />
      )}
    </header>
  );
}

