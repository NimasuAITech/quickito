"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@nimasu/ui";

/**
 * Right/left slide-over panel. Built on a portal-free fixed overlay (no extra
 * radix dep) matching the reference `.create-overlay`/`.create-panel` design.
 * Full-width on mobile, fixed max-width on desktop. Closes on Escape + backdrop.
 */
export function Sheet({
  open,
  onOpenChange,
  side = "right",
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: "right" | "left";
  className?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange(false);
    }
    document.addEventListener("keydown", onKey);
    // Lock body scroll while the sheet is open.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 bg-[rgba(7,18,14,0.5)] backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
        aria-hidden
      />
      <div
        className={cn(
          "relative ml-auto h-full w-full flex flex-col bg-background shadow-2xl",
          "sm:w-[min(780px,78vw)]",
          side === "left" && "mr-auto ml-0",
          "animate-in",
          side === "right" ? "slide-in-from-right" : "slide-in-from-left",
          "duration-200",
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function SheetHeader({
  eyebrow,
  title,
  description,
  onClose,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  onClose: () => void;
}) {
  return (
    <div className="shrink-0 border-b border-border bg-card px-5 py-4 flex items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
            {eyebrow}
          </span>
        )}
        <h2 className="text-xl font-extrabold tracking-tight text-foreground mt-1">{title}</h2>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      <button
        onClick={onClose}
        aria-label="Close"
        className="shrink-0 h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-accent transition-colors"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

export function SheetBody({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex-1 overflow-y-auto p-5", className)}>{children}</div>;
}

export function SheetFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="shrink-0 border-t border-border bg-card px-5 py-3 flex items-center justify-between gap-3">
      {children}
    </div>
  );
}

