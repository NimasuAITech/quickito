"use client";

import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@nimasu/ui";
import { ChevronRight, Check } from "lucide-react";

export interface Plant {
  id: string;
  label: string;
}

/**
 * Display-only plant/tenant switcher. Persists the choice to a cookie
 * (`active_plant`) so it survives reloads; wiring the selection to real
 * per-plant data is a later concern.
 */
export function PlantSwitcher({
  plants,
  defaultPlantId,
}: {
  plants: Plant[];
  defaultPlantId?: string | undefined;
}) {
  const [activeId, setActiveId] = useState(defaultPlantId ?? plants[0]?.id ?? "");
  const active = plants.find((p) => p.id === activeId) ?? plants[0];

  function select(id: string) {
    setActiveId(id);
    document.cookie = `active_plant=${id}; max-age=31536000; path=/; SameSite=Lax`;
  }

  if (!active) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-full border border-border/60 bg-emerald-50 dark:bg-emerald-500/10 px-3 h-9 text-sm font-medium text-foreground hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-colors"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
          <span className="truncate max-w-[9rem]">{active.label}</span>
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {plants.map((p) => (
          <DropdownMenuItem key={p.id} onSelect={() => select(p.id)} className="gap-2">
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                p.id === active.id ? "bg-emerald-500" : "bg-muted-foreground/30"
              }`}
            />
            <span className="flex-1 truncate">{p.label}</span>
            {p.id === active.id && <Check className="h-4 w-4 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

