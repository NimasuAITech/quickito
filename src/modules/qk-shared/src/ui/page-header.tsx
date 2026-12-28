"use client";

import type { LucideIcon } from "lucide-react";

/**
 * Standard page header — reference `.page-heading`: uppercase eyebrow, large
 * title, subtitle, right-aligned actions. Stacks on mobile.
 */
export function PageHeader({
  eyebrow,
  eyebrowIcon: EyebrowIcon,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  eyebrowIcon?: LucideIcon;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[#078063] dark:text-emerald-400 mb-1.5">
            {EyebrowIcon && <EyebrowIcon className="h-3.5 w-3.5" />}
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl sm:text-[25px] font-extrabold tracking-[-0.04em] text-foreground leading-[1.2]">
          {title}
        </h1>
        {subtitle && <p className="text-[12.5px] text-muted-foreground mt-1 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

