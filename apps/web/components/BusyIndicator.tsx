"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Shows a toast while a save is in flight and blocks the button that started it. */
export function BusyIndicator() {
  const [pending, setPending] = useState(0);
  useEffect(() => {
    let last: { el: HTMLElement; at: number } | null = null;
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.("button");
      if (!el) return;
      if (el.dataset["busy"]) { e.preventDefault(); e.stopPropagation(); return; }
      last = { el, at: Date.now() };
    };
    const original = window.fetch;
    window.fetch = async (input, init) => {
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      if (method === "GET" || method === "HEAD") return original(input, init);
      const el = last && Date.now() - last.at < 1000 ? last.el : null;
      if (el) el.dataset["busy"] = "1";
      setPending((n) => n + 1);
      try {
        return await original(input, init);
      } finally {
        if (el) delete el.dataset["busy"];
        setPending((n) => n - 1);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => { window.fetch = original; document.removeEventListener("click", onClick, true); };
  }, []);
  if (!pending) return null;
  return createPortal(
    <div role="status" className="fixed bottom-4 right-4 z-[100] w-48 rounded-lg border border-border bg-card p-3 text-sm shadow-lg">
      Working…
      <div className="mt-2 h-1 animate-pulse rounded bg-primary" />
    </div>,
    document.body,
  );
}
