"use client";
import { TimelineProvider } from "@nimasu/qk-shared/ui-kit";
import type { TimelineRow } from "../lib/timeline";

export function TimelineSwitch({ rows, children }: { rows: TimelineRow[] | null; children: React.ReactNode }) {
  return <TimelineProvider enabled={rows !== null}>{children}</TimelineProvider>;
}
