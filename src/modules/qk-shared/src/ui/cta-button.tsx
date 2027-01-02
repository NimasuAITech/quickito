"use client";

import * as React from "react";
import Link, { type LinkProps } from "next/link";

export type CtaVariant = "primary" | "secondary" | "danger";

const BASE =
  "inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all disabled:opacity-50 disabled:pointer-events-none cursor-pointer";

const VARIANT_CLASS: Record<CtaVariant, string> = {
  primary: "qk-btn-primary",
  secondary: "qk-cta-secondary border border-border bg-card text-foreground hover:bg-accent",
  danger:
    "qk-cta-danger border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20",
};

export function ctaClassName(variant: CtaVariant = "primary", className?: string): string {
  return [BASE, VARIANT_CLASS[variant], className].filter(Boolean).join(" ");
}

export interface CtaButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: CtaVariant;
}

export const CtaButton = React.forwardRef<HTMLButtonElement, CtaButtonProps>(
  ({ variant = "primary", type = "button", className, ...props }, ref) => (
    <button ref={ref} type={type} className={ctaClassName(variant, className)} {...props} />
  )
);
CtaButton.displayName = "CtaButton";

export interface CtaLinkProps extends LinkProps {
  variant?: CtaVariant;
  className?: string;
  children: React.ReactNode;
  "data-track"?: string;
}

export function CtaLink({ variant = "primary", className, ...props }: CtaLinkProps) {
  return <Link className={ctaClassName(variant, className)} {...props} />;
}
