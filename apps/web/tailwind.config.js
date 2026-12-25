const { sharedConfig } = require("@nimasu/tailwind-config");

/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    // This standalone repo's own source: qk-* module UI + aggregator.
    // Scope to each module's src/ (NOT ../../src/** — that glob also walked the
    // modules' symlinked node_modules and wedged the dev server's compiler).
    "../../src/modules/*/src/**/*.{ts,tsx}",
    "../../src/index.ts",
    // @nimasu/ui is consumed as source via a file: link into the pnpm store;
    // scan its components so their utility classes aren't purged (dialogs, etc).
    "../../node_modules/.pnpm/@nimasu+ui@*/node_modules/@nimasu/ui/src/**/*.{ts,tsx}",
  ],
  presets: [sharedConfig],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "slide-in-from-bottom": {
          from: { transform: "translateY(8px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.2s ease-out",
        "slide-in": "slide-in-from-bottom 0.2s ease-out",
      },
    },
  },
};

module.exports = config;

