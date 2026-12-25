"use client";

import { createContext, useContext, useState } from "react";
import { X, Sparkles } from "lucide-react";
import { cn } from "../../lib/utils";

interface AIPanelContextValue {
  /** The panel body a record page docks; null hides the panel entirely. */
  content: React.ReactNode | null;
  setContent: (content: React.ReactNode | null) => void;
  /** Mobile sheet open state (desktop renders inline, ignores this). */
  open: boolean;
  setOpen: (open: boolean) => void;
}

const AIPanelContext = createContext<AIPanelContextValue | null>(null);

export function AIPanelProvider({ children }: { children: React.ReactNode }) {
  const [content, setContent] = useState<React.ReactNode | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <AIPanelContext.Provider value={{ content, setContent, open, setOpen }}>
      {children}
    </AIPanelContext.Provider>
  );
}

export function useAIPanel() {
  const ctx = useContext(AIPanelContext);
  if (!ctx) throw new Error("useAIPanel must be used within AIPanelProvider");
  return ctx;
}

/**
 * Renders the docked AI panel. On xl+ it's a fixed-width right column; below xl
 * it collapses to a floating trigger that opens a right-side sheet. Renders
 * nothing when no page has docked content.
 */
export function AIPanelDock() {
  const ctx = useContext(AIPanelContext);
  if (!ctx || ctx.content == null) return null;
  const { content, open, setOpen } = ctx;

  return (
    <>
      {/* Desktop: inline right column */}
      <aside className="hidden xl:block w-80 shrink-0 border-l border-border/60 bg-card/40 overflow-y-auto">
        <div className="p-4">{content}</div>
      </aside>

      {/* Mobile/tablet: floating trigger + slide-over sheet */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open AI context"
        className="xl:hidden fixed bottom-5 right-5 z-40 h-12 w-12 rounded-full bg-brand-gradient text-white shadow-soft-lg flex items-center justify-center active:scale-95 transition-transform"
      >
        <Sparkles className="h-5 w-5" />
      </button>

      {open && (
        <div className="xl:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div
            className={cn(
              "absolute inset-y-0 right-0 w-[22rem] max-w-[90%] bg-card shadow-xl overflow-y-auto",
              "animate-in slide-in-from-right duration-200"
            )}
          >
            <div className="flex items-center justify-between p-3 border-b border-border">
              <span className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" /> AI context
              </span>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="p-1 rounded-md text-muted-foreground hover:bg-accent"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4">{content}</div>
          </div>
        </div>
      )}
    </>
  );
}

