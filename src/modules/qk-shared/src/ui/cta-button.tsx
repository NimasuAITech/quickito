"use client";

import * as React from "react";
import Link, { type LinkProps } from "next/link";
import { ctaClassName, type CtaVariant } from "@nimasu/ui";

export { CtaButton, ctaClassName, type CtaVariant, type CtaButtonProps } from "@nimasu/ui";

export interface CtaLinkProps extends LinkProps {
  variant?: CtaVariant;
  className?: string;
  children: React.ReactNode;
  "data-track"?: string;
}

export function CtaLink({ variant = "primary", className, ...props }: CtaLinkProps) {
  return <Link className={ctaClassName(variant, className)} {...props} />;
}
