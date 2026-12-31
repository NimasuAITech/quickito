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
  return parts.l < 55 ? "0 0% 100%" : `${parts.h} ${Math.min(parts.s, 20)}% 10%`;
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

  const lightOverrides: Record<string, string> = {};
  const darkOverrides: Record<string, string> = {};

  const primaryParts = branding.primaryColor ? hexToHslParts(branding.primaryColor) : null;
  const accentParts = branding.accentColor ? hexToHslParts(branding.accentColor) : null;

  if (primaryParts) {
    const v = toVar(primaryParts);
    const darkPrimary = { h: primaryParts.h, s: Math.max(primaryParts.s, 55), l: Math.max(primaryParts.l, 54) };
    const darkButton = { h: primaryParts.h, s: Math.max(primaryParts.s, 55), l: Math.min(Math.max(primaryParts.l, 32), 46) };
    const softLight = `${primaryParts.h} ${Math.min(primaryParts.s, 58)}% 92%`;
    const softDark = `${primaryParts.h} ${Math.min(primaryParts.s, 40)}% 18%`;

    lightOverrides["--primary"] = v;
    lightOverrides["--primary-foreground"] = contrastForeground(primaryParts);
    lightOverrides["--ring"] = v;
    lightOverrides["--sidebar-active"] = v;
    lightOverrides["--sidebar-active-foreground"] = contrastForeground(primaryParts);
    lightOverrides["--brand-soft-hsl"] = softLight;

    const topHex = branding.accentColor ?? `hsl(${primaryParts.h} ${primaryParts.s}% ${Math.min(primaryParts.l + 8, 52)}%)`;
    const botHex = `hsl(${primaryParts.h} ${primaryParts.s}% ${Math.max(primaryParts.l - 7, 14)}%)`;
    lightOverrides["--button-gradient"] = `linear-gradient(180deg, ${topHex}, ${botHex})`;
    lightOverrides["--workspace-gradient"] = `linear-gradient(135deg, ${branding.primaryColor}, ${botHex})`;

    darkOverrides["--primary"] = toVar(darkPrimary);
    darkOverrides["--primary-foreground"] = contrastForeground(darkPrimary);
    darkOverrides["--ring"] = toVar(darkPrimary);
    darkOverrides["--sidebar-active"] = toVar(darkButton);
    darkOverrides["--sidebar-active-foreground"] = "0 0% 100%";
    darkOverrides["--brand-soft-hsl"] = softDark;
    darkOverrides["--button-gradient"] = `linear-gradient(180deg, hsl(${darkButton.h} ${darkButton.s}% ${Math.min(darkButton.l + 6, 52)}%), hsl(${darkButton.h} ${darkButton.s}% ${Math.max(darkButton.l - 8, 22)}%))`;
    darkOverrides["--workspace-gradient"] = `linear-gradient(135deg, hsl(${darkButton.h} ${darkButton.s}% ${darkButton.l}%), hsl(${darkButton.h} ${darkButton.s}% 14%))`;
  }

  if (branding.secondaryColor) {
    const parts = hexToHslParts(branding.secondaryColor);
    if (parts) {
      lightOverrides["--secondary"] = toVar(parts);
      lightOverrides["--secondary-foreground"] = contrastForeground(parts);
    }
  }

  if (accentParts) {
    const softAccentLight = `${accentParts.h} ${Math.min(accentParts.s, 55)}% 92%`;
    const softAccentDark = `${accentParts.h} ${Math.min(accentParts.s, 42)}% 18%`;
    lightOverrides["--accent"] = softAccentLight;
    lightOverrides["--accent-foreground"] = `${accentParts.h} ${Math.min(accentParts.s, 60)}% 20%`;
    lightOverrides["--brand-accent"] = toVar(accentParts);
    darkOverrides["--accent"] = softAccentDark;
    darkOverrides["--accent-foreground"] = `${accentParts.h} ${Math.min(accentParts.s, 60)}% 85%`;
    darkOverrides["--brand-accent"] = toVar({ h: accentParts.h, s: Math.max(accentParts.s, 55), l: Math.max(accentParts.l, 56) });
  }

  if (branding.navigationColor) {
    const parts = hexToHslParts(branding.navigationColor);
    if (parts) {
      const navCss = toVar(parts);
      const dark = parts.l < 50;
      const fg = dark
        ? `${parts.h} ${Math.min(parts.s, 25)}% 75%`
        : `${parts.h} ${Math.min(parts.s, 30)}% 20%`;
      const border = dark
        ? `${parts.h} ${Math.min(parts.s, 30)}% ${Math.min(parts.l + 8, 30)}%`
        : `${parts.h} ${Math.min(parts.s, 30)}% ${Math.max(parts.l - 12, 60)}%`;
      lightOverrides["--sidebar"] = navCss;
      lightOverrides["--sidebar-foreground"] = fg;
      lightOverrides["--sidebar-border"] = border;
      darkOverrides["--sidebar"] = navCss;
      darkOverrides["--sidebar-foreground"] = fg;
      darkOverrides["--sidebar-border"] = border;
    }
  }

  if (branding.fontFamily) {
    lightOverrides["--font-sans"] = `"${branding.fontFamily}", system-ui, sans-serif`;
  }

  if (Object.keys(lightOverrides).length === 0 && Object.keys(darkOverrides).length === 0) return null;

  const lightCss = Object.keys(lightOverrides).length
    ? `:root { ${Object.entries(lightOverrides).map(([k, v]) => `${k}: ${v};`).join(" ")} }`
    : "";
  const darkCss = Object.keys(darkOverrides).length
    ? `.dark { ${Object.entries(darkOverrides).map(([k, v]) => `${k}: ${v};`).join(" ")} }`
    : "";

  return <style dangerouslySetInnerHTML={{ __html: `${lightCss}\n${darkCss}` }} />;
}
