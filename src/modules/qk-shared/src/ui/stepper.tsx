"use client";

import { Check } from "lucide-react";
import { cn } from "@nimasu/ui";

export interface Step {
  id: string;
  label: string;
  hint?: string;
}

/**
 * Horizontal numbered stepper for the create slide-over. Matches the reference
 * `.create-stepper`: completed steps show a check, the active step is ringed.
 * On mobile it compacts to dots + the active label.
 */
export function Stepper({
  steps,
  current,
  completed = [],
  onStepClick,
}: {
  steps: Step[];
  current: number;
  completed?: number[];
  onStepClick?: (index: number) => void;
}) {
  return (
    <div className="shrink-0 border-b border-border bg-card px-5">
      {/* Desktop / tablet: full stepper */}
      <div className="hidden sm:grid" style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}>
        {steps.map((step, i) => {
          const isComplete = completed.includes(i);
          const isActive = i === current;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onStepClick?.(i)}
              disabled={!onStepClick}
              className="relative flex items-center gap-2.5 py-4 text-left disabled:cursor-default"
            >
              {/* connector */}
              {i < steps.length - 1 && (
                <span
                  className={cn(
                    "absolute top-[29px] left-9 right-0 h-px",
                    isComplete ? "bg-primary/60" : "bg-border"
                  )}
                />
              )}
              <span
                className={cn(
                  "relative z-10 grid h-6 w-6 place-items-center rounded-full border text-[10px] font-bold shrink-0",
                  isComplete
                    ? "bg-primary border-primary text-primary-foreground"
                    : isActive
                      ? "border-primary text-primary bg-card ring-4 ring-primary/10"
                      : "border-border text-muted-foreground bg-card"
                )}
              >
                {isComplete ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              <span className="relative z-10 bg-card pr-2 min-w-0">
                <span
                  className={cn(
                    "block text-[11px] font-semibold truncate",
                    isActive ? "text-primary" : "text-foreground"
                  )}
                >
                  {step.label}
                </span>
                {step.hint && (
                  <span className="block text-[9px] text-muted-foreground truncate">{step.hint}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile: dots + active label */}
      <div className="sm:hidden flex items-center gap-3 py-3">
        <div className="flex items-center gap-1.5">
          {steps.map((step, i) => (
            <span
              key={step.id}
              className={cn(
                "h-2 w-2 rounded-full",
                i === current ? "bg-primary w-5" : completed.includes(i) ? "bg-primary/50" : "bg-border"
              )}
            />
          ))}
        </div>
        <span className="text-sm font-semibold text-foreground">
          {steps[current]?.label}
          <span className="text-muted-foreground font-normal">
            {" "}· {current + 1}/{steps.length}
          </span>
        </span>
      </div>
    </div>
  );
}

