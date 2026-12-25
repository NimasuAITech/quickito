"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@nimasu/ui";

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
  const [active, setActive] = useState(defaultView ?? views[0]?.id ?? "");
  const activeView = views.find((v) => v.id === active) ?? views[0];

  return (
    <div className="rounded-xl border border-border bg-card shadow-soft overflow-hidden">
      <div className="min-h-12 border-b border-border px-3 sm:px-4 flex flex-wrap items-center justify-between gap-2 py-1.5">
        <div className="flex items-center gap-5 overflow-x-auto">
          {views.map((v) => (
            <button
              key={v.id}
              onClick={() => setActive(v.id)}
              className={cn(
                "border-b-2 py-2 text-[11px] font-semibold whitespace-nowrap transition-colors -mb-[7px]",
                v.id === active
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {onFilterChange && (
            <div className="flex items-center gap-1.5 h-8 rounded-md border border-border bg-muted/40 px-2 text-muted-foreground">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <input
                type="text"
                placeholder={filterPlaceholder}
                onChange={(e) => onFilterChange(e.target.value)}
                className="w-28 sm:w-40 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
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

