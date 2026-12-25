"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Menu,
  Search,
  HelpCircle,
  Bell,
  ChevronDown,
  UserCircle,
  LogOut,
} from "lucide-react";
import { ThemeToggle } from "@nimasu/ui";
import type { NavItem } from "@nimasu/types";
import { authClient } from "@nimasu/auth/client";
import { useMobileNav } from "./mobile-nav-context";
import { CommandPalette } from "./command-palette";

interface BrandBarProps {
  navItems: NavItem[];
  userName: string;
  userEmail: string;
}

export function BrandBar({
  navItems,
  userName,
  userEmail,
}: BrandBarProps) {
  const router = useRouter();
  const { setOpen: setMobileNavOpen } = useMobileNav();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    await authClient.signOut();
    router.push("/sign-in");
  }

  const initials = userName
    ? userName.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : "?";

  return (
    <header className="h-16 border-b border-border/50 bg-card/80 backdrop-blur-sm flex items-center px-3 md:px-5 gap-3 shrink-0">
      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileNavOpen(true)}
        aria-label="Open menu"
        className="md:hidden w-10 h-10 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-accent transition-colors shrink-0"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Brand lockup */}
      <Link href="/dashboard" className="flex items-center gap-2.5 shrink-0">
        <div className="w-8 h-8 bg-brand-gradient rounded-lg flex items-center justify-center text-white font-bold text-sm shadow-sm">
          Q
        </div>
        <span className="font-semibold text-foreground hidden sm:block">Quickito</span>
        <span className="hidden lg:inline text-[10px] font-semibold uppercase tracking-wider text-primary bg-primary/10 rounded px-1.5 py-0.5">
          Manufacturing
        </span>
      </Link>

      {/* ⌘K search — grows to fill on desktop, icon-only on mobile */}
      <button
        type="button"
        onClick={() => setCmdOpen(true)}
        aria-label="Search"
        className="ml-auto md:ml-6 flex items-center gap-2 rounded-xl border border-border/60 bg-muted/40 hover:bg-muted transition-colors h-10 px-3 text-sm text-muted-foreground md:flex-1 md:max-w-md"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="hidden md:inline flex-1 text-left truncate">
          Search orders, parts, customers…
        </span>
        <kbd className="hidden md:inline-flex items-center gap-0.5 rounded border border-border bg-background px-1.5 text-[11px] font-medium text-muted-foreground">
          ⌘K
        </kbd>
      </button>

      {/* Right controls */}
      <div className="flex items-center gap-1.5 md:gap-2 md:ml-auto shrink-0">
        <ThemeToggle />

        <button
          type="button"
          aria-label="Help"
          className="w-9 h-9 rounded-lg hidden sm:flex items-center justify-center text-muted-foreground hover:bg-accent transition-colors"
        >
          <HelpCircle className="h-4 w-4" />
        </button>

        <button
          type="button"
          disabled
          aria-label="Notifications (coming soon)"
          className="w-9 h-9 rounded-lg hidden sm:flex items-center justify-center text-muted-foreground/50"
        >
          <Bell className="h-4 w-4" />
        </button>

        {/* User menu */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-accent transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary">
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
    </header>
  );
}

