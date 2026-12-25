import type { ModuleManifest } from "@nimasu/types";

export const qkComplianceManifest: ModuleManifest = {
  id: "qk-compliance",
  name: "Quickito: GST / E-invoice",
  version: "1.0.0",
  category: "vertical",
  dependsOn: ["qk-billing"],
  navItems: [],
  settingsTabs: [
    { id: "compliance", label: "E-invoice / GSP", href: "/dashboard/settings/compliance" },
  ],
  webhookEvents: [
    "qk.einvoice.irn_generated",
    "qk.einvoice.irn_cancelled",
    "qk.einvoice.eway_generated",
  ],
  dbTables: ["qk_einvoice_log", "qk_gsp_credentials"],
};

