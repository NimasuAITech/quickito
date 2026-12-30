"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

/**
 * Horizontal progress bar positioned right below the top header (64px) while
 * mutations, slow GET/cache requests, or route navigations are in flight.
 */
export function BusyIndicator() {
  const pathname = usePathname();
  const [active, setActive] = useState(0);
  const [navPending, setNavPending] = useState(false);
  const [slow, setSlow] = useState(false);
  const [topOffset, setTopOffset] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setTopOffset(document.querySelector(".qk-topbar") ? 64 : 0);
  }, [pathname]);

  useEffect(() => {
    setNavPending(false);
  }, [pathname]);

  useEffect(() => {
    let last: { el: HTMLElement; at: number } | null = null;

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const btn = target.closest?.("button");
      if (btn) {
        if (btn.dataset["busy"]) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        last = { el: btn, at: Date.now() };
      }

      const anchor = target.closest?.("a[href]") as HTMLAnchorElement | null;
      if (
        anchor &&
        anchor.origin === window.location.origin &&
        anchor.target !== "_blank" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.shiftKey &&
        anchor.pathname !== window.location.pathname
      ) {
        setNavPending(true);
      }
    };

    const original = window.fetch;
    window.fetch = async (input, init) => {
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      const isMutation = method !== "GET" && method !== "HEAD";
      const el = isMutation && last && Date.now() - last.at < 1000 ? last.el : null;
      if (el) el.dataset["busy"] = "1";

      let counted = false;
      let slowTimer: ReturnType<typeof setTimeout> | null = null;

      if (isMutation) {
        counted = true;
        setActive((n) => n + 1);
      } else {
        // Show progress bar for slow GET / cache fetches (> 150ms)
        slowTimer = setTimeout(() => {
          counted = true;
          setActive((n) => n + 1);
        }, 150);
      }

      try {
        return await original(input, init);
      } finally {
        if (slowTimer) clearTimeout(slowTimer);
        if (el) delete el.dataset["busy"];
        if (counted) setActive((n) => Math.max(0, n - 1));
      }
    };

    document.addEventListener("click", onClick, true);
    return () => {
      window.fetch = original;
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  const isBusy = active > 0 || navPending;

  useEffect(() => {
    if (!isBusy) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), 1500);
    return () => clearTimeout(t);
  }, [isBusy]);

  if (!mounted || !isBusy) return null;

  return createPortal(
    <div
      role="progressbar"
      aria-busy="true"
      aria-label="Loading"
      style={{ top: `${topOffset}px` }}
      className="fixed left-0 right-0 z-[95] pointer-events-none"
    >
      <div className="h-[3px] w-full bg-[#08775b]/15 overflow-hidden">
        <div className="qk-progress-indeterminate h-full bg-gradient-to-r from-[#0ca77d] via-[#35d399] to-[#08775b]" />
      </div>
      {slow && (
        <div className="mx-auto mt-1 w-fit rounded-full border border-[#08775b]/25 bg-card/95 backdrop-blur-sm px-3 py-0.5 text-[10px] font-semibold text-foreground shadow-sm">
          Waiting for server / cache…
        </div>
      )}
    </div>,
    document.body
  );
}
