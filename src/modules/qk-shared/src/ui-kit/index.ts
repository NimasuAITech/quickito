// Client-safe UI kit barrel — ONLY the redesign primitives, none of which
// import server/DB code. Client components in modules import from here
// (@nimasu/qk-shared/ui-kit) instead of the main ./ui barrel, which also
// re-exports the server-coupled DashboardHome (pulls qk-db → node:crypto).
export { Sheet, SheetHeader, SheetBody, SheetFooter } from "../ui/sheet";
export { Stepper, type Step } from "../ui/stepper";
export { PageHeader } from "../ui/page-header";
export { DataTable, type Column } from "../ui/data-table";
export { ViewTabs, ComingSoonView, type ViewDef } from "../ui/view-tabs";
export { TimelineGrid, TimelineProvider, useTimelineEnabled, toTimelineItems, type TimelineItem } from "../ui/timeline-grid";
export { AiImportButton, type ExtractionCandidate } from "../ui/ai-import-button";
export { AIContextPanel, type ContextSignal } from "../ui/ai-context-panel";
export { AiGatewayProvider, useAiGatewayEnabled } from "../ui/ai-gateway-context";
export { StatusBadge, moneyInr, dateShort, dateTiny, type StatusTone } from "../ui/format";
export { ImportWizard, type WizardField, type ExtractedLineItem } from "../ui/import-wizard";

