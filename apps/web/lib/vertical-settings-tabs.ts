// Vertical-specific settings tabs — a CLIENT-SAFE module with no server/DB
// imports. The client settings layout (settings/layout.tsx, "use client")
// needs this list; importing it via @/lib/active-vertical dragged that file's
// server-only `@nimasu/qk-shared` resolvers (→ qk-db → postgres → node:fs)
// into the client bundle and broke the build. Keep this file free of any
// `@nimasu/qk-*` runtime imports. See also nav-groups.ts for the same pattern.
export const verticalSettingsTabs: { label: string; href: string }[] = [
  { label: "Company Profile", href: "/dashboard/settings/company" },
  { label: "E-invoice / GSP", href: "/dashboard/settings/compliance" },
];

