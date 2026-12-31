"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@nimasu/ui";
import { useTimelineEnabled } from "./timeline-grid";

export interface ViewDef {
  id: string;
  label: string;
  content: React.ReactNode;
}

/**
 * Card wrapper with a Table/Board/Timeline tab bar + an optional filter/actions
 * toolbar (reference `.data-section` / `.data-toolbar` / `.view-tabs`). Renders
 * the active view's content. Responsive: tabs scroll, toolbar wraps on mobile.
 */
export function ViewTabs({
  views,
  defaultView,
  filterPlaceholder = "Filter records",
  onFilterChange,
  toolbarExtra,
}: {
  views: ViewDef[];
  defaultView?: string;
  filterPlaceholder?: string;
  onFilterChange?: (value: string) => void;
  toolbarExtra?: React.ReactNode;
}) {
  const timelineEnabled = useTimelineEnabled();
  const visibleViews = timelineEnabled ? views : views.filter((v) => v.id !== "timeline");
  const [active, setActive] = useState(defaultView ?? visibleViews[0]?.id ?? "");
  const activeView = visibleViews.find((v) => v.id === active) ?? visibleViews[0];

  return (
    <div className="qk-data-card overflow-hidden">
      <div className="min-h-[49px] bg-white/50 dark:bg-transparent border-b border-[#183e32]/[0.12] dark:border-border px-3 sm:px-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-5 self-stretch overflow-x-auto">
          {visibleViews.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setActive(v.id)}
              className={cn(
                "border-b-2 py-3 text-[11.5px] font-semibold whitespace-nowrap transition-colors",
                v.id === active
                  ? "border-[#0ba17a] text-[#08775b] dark:text-emerald-300 dark:border-emerald-400"
                  : "border-transparent text-[#7b8681] dark:text-muted-foreground hover:text-foreground"
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 py-1.5">
          {onFilterChange && (
            <div className="flex items-center gap-1.5 h-[30px] rounded-[7px] border border-[#dce2df] dark:border-border bg-[#f7faf9]/85 dark:bg-muted/40 px-2.5 text-[#87918d] focus-within:border-[#08775b]/50 focus-within:ring-2 focus-within:ring-[#08775b]/10 transition-all">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <input
                type="text"
                placeholder={filterPlaceholder}
                onChange={(e) => onFilterChange(e.target.value)}
                className="w-28 sm:w-[150px] bg-transparent text-[11px] text-foreground outline-none placeholder:text-[#87918d]"
              />
            </div>
          )}
          {toolbarExtra}
        </div>
      </div>
      {activeView?.content}
    </div>
  );
}

/** Centered empty state for Board/Timeline views not yet implemented. */
export function ComingSoonView({ label }: { label: string }) {
  return (
    <div className="min-h-[220px] grid place-items-center p-10 text-center">
      <div>
        <p className="text-sm font-medium text-foreground">{label} view coming soon</p>
        <p className="text-xs text-muted-foreground mt-1">
          Switch to the Table view to work with these records today.
        </p>
      </div>
    </div>
  );
}

