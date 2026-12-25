export { QuickitoDashboard } from "./QuickitoDashboard";
export { DashboardHome } from "./DashboardHome";
export { CompanyProfileForm, CompanyProfileView } from "./CompanyProfileForm";
export type { CompanyProfileFormState } from "./CompanyProfileForm";

// NOTE: redesign primitives (Sheet, Stepper, DataTable, PageHeader, ViewTabs,
// AiImportButton, AIContextPanel) are client-safe and live in the separate
// "@nimasu/qk-shared/ui-kit" barrel — do NOT re-export them here, because this
// barrel also exports DashboardHome which pulls server-only qk-db (node:crypto)
// into any client bundle that imports from "@nimasu/qk-shared/ui".

