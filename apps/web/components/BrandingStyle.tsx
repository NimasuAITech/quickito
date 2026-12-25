// Converts hex color to HSL parts. CSS variables for Tailwind use "H S% L%"
// format (no hsl() wrapper). Returns the numeric HSL parts so callers can
// derive readable foreground/border shades from the same color.
function hexToHslParts(hex: string): { h: number; s: number; l: number } | null {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return null;

  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function toVar(parts: { h: number; s: number; l: number }): string {
  return `${parts.h} ${parts.s}% ${parts.l}%`;
}

// Picks a readable foreground (near-white or near-black) for a given background
// based on its lightness, matched to the color's hue for a cohesive feel.
function contrastForeground(parts: { h: number; s: number; l: number }): string {
  return parts.l < 55 ? "0 0% 100%" : `${parts.h} ${Math.min(parts.s, 20)}% 12%`;
}

interface BrandingConfig {
  primaryColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  navigationColor?: string | null;
  fontFamily?: string | null;
}

interface BrandingStyleProps {
  branding: BrandingConfig | null;
}

export function BrandingStyle({ branding }: BrandingStyleProps) {
  if (!branding) return null;

  const overrides: Record<string, string> = {};

  if (branding.primaryColor) {
    const parts = hexToHslParts(branding.primaryColor);
    if (parts) {
      const v = toVar(parts);
      overrides["--primary"] = v;
      overrides["--primary-foreground"] = contrastForeground(parts);
      overrides["--ring"] = v;
      // Active nav item tracks the primary color.
      overrides["--sidebar-active"] = v;
      overrides["--sidebar-active-foreground"] = contrastForeground(parts);
    }
  }

  if (branding.secondaryColor) {
    const parts = hexToHslParts(branding.secondaryColor);
    if (parts) {
      overrides["--secondary"] = toVar(parts);
      overrides["--secondary-foreground"] = contrastForeground(parts);
    }
  }

  if (branding.accentColor) {
    const parts = hexToHslParts(branding.accentColor);
    if (parts) {
      overrides["--accent"] = toVar(parts);
      overrides["--accent-foreground"] = contrastForeground(parts);
    }
  }

  if (branding.navigationColor) {
    const parts = hexToHslParts(branding.navigationColor);
    if (parts) {
      overrides["--sidebar"] = toVar(parts);
      const dark = parts.l < 50;
      // Muted foreground + border derived from the nav color's own hue so the
      // sidebar reads as one cohesive surface regardless of the chosen color.
      overrides["--sidebar-foreground"] = dark
        ? `${parts.h} ${Math.min(parts.s, 25)}% 75%`
        : `${parts.h} ${Math.min(parts.s, 30)}% 20%`;
      overrides["--sidebar-border"] = dark
        ? `${parts.h} ${Math.min(parts.s, 30)}% ${Math.min(parts.l + 8, 30)}%`
        : `${parts.h} ${Math.min(parts.s, 30)}% ${Math.max(parts.l - 12, 60)}%`;
    }
  }

  if (branding.fontFamily) {
    overrides["--font-sans"] = `"${branding.fontFamily}", system-ui, sans-serif`;
  }

  if (Object.keys(overrides).length === 0) return null;

  const css = `:root { ${Object.entries(overrides).map(([k, v]) => `${k}: ${v};`).join(" ")} }`;

  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}

