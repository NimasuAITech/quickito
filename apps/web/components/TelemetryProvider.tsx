"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

interface QueuedEvent {
  action: string;
  moduleId?: string;
  metadata?: Record<string, unknown>;
}

// Map a dashboard path to a feature moduleId
function moduleIdFromPath(path: string): string | undefined {
  // Learnity
  if (path.startsWith("/dashboard/courses")) return "edu-courses";
  if (path.startsWith("/dashboard/people")) return "edu-people";
  // Quickito
  if (path.startsWith("/dashboard/enquiries")) return "qk-enquiry";
  if (path.startsWith("/dashboard/quotations")) return "qk-enquiry";
  if (path.startsWith("/dashboard/followups")) return "qk-enquiry";
  if (path.startsWith("/dashboard/inventory")) return "qk-inventory";
  if (path.startsWith("/dashboard/bom")) return "qk-bom";
  if (path.startsWith("/dashboard/sales-orders")) return "qk-sales";
  if (path.startsWith("/dashboard/purchase")) return "qk-purchase";
  if (path.startsWith("/dashboard/billing")) return "qk-billing";
  if (path.startsWith("/dashboard/settings/compliance")) return "qk-compliance";
  return undefined;
}

function evt(action: string, path: string, extra?: Record<string, unknown>): QueuedEvent {
  const moduleId = moduleIdFromPath(path);
  return {
    action,
    metadata: { path, ...extra },
    ...(moduleId !== undefined ? { moduleId } : {}),
  };
}

let flushTimer: ReturnType<typeof setTimeout> | null = null;
const queue: QueuedEvent[] = [];

function enqueue(event: QueuedEvent) {
  queue.push(event);
  if (flushTimer) clearTimeout(flushTimer);
  // Debounce: send after 1.5s idle or when 10 events accumulate
  if (queue.length >= 10) {
    flush();
  } else {
    flushTimer = setTimeout(flush, 1500);
  }
}

function flush() {
  if (queue.length === 0) return;
  const batch = queue.splice(0, queue.length);
  navigator.sendBeacon("/api/telemetry", JSON.stringify({ events: batch }));
}

export function TelemetryProvider() {
  const pathname = usePathname();
  const prevPathRef = useRef<string | null>(null);
  const enterTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    const prev = prevPathRef.current;
    const now = Date.now();

    // On first mount, just record entry time
    if (prev === null) {
      prevPathRef.current = pathname;
      enterTimeRef.current = now;
      enqueue(evt("telemetry:page.view", pathname));
      return;
    }

    // Path changed — record duration on previous page
    const durationSeconds = Math.round((now - enterTimeRef.current) / 1000);
    if (durationSeconds > 1) {
      enqueue(evt("telemetry:page.duration", prev, { durationSeconds }));
    }

    // Record view on new page
    enqueue(evt("telemetry:page.view", pathname));

    prevPathRef.current = pathname;
    enterTimeRef.current = now;
  }, [pathname]);

  // Flush duration on tab close / navigate away
  useEffect(() => {
    function handleUnload() {
      const durationSeconds = Math.round((Date.now() - enterTimeRef.current) / 1000);
      if (durationSeconds > 1 && prevPathRef.current) {
        queue.push(evt("telemetry:page.duration", prevPathRef.current, { durationSeconds }));
      }
      flush();
    }
    window.addEventListener("pagehide", handleUnload);
    return () => window.removeEventListener("pagehide", handleUnload);
  }, []);

  // Delegated click tracking for data-track="feature-name" elements
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = (e.target as HTMLElement).closest("[data-track]") as HTMLElement | null;
      if (!target) return;
      const feature = target.dataset.track;
      if (!feature) return;
      enqueue(evt("telemetry:feature.click", window.location.pathname, { feature }));
    }
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  return null;
}

