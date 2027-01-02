// Client-safe UI kit barrel — ONLY the redesign primitives, none of which
// import server/DB code. Client components in modules import from here
// (@nimasu/qk-shared/ui-kit) instead of the main ./ui barrel, which also
// re-exports the server-coupled DashboardHome (pulls qk-db → node:crypto).
export {
  Sheet,
  SheetHeader,
  SheetBody,
  SheetFooter,
  Stepper,
  type Step,
  PageHeader,
  CtaButton,
  ctaClassName,
  type CtaVariant,
  type CtaButtonProps,
} from "@nimasu/ui";
export { CtaLink, type CtaLinkProps } from "../ui/cta-button";
export { DataTable, type Column } from "../ui/data-table";
export { ViewTabs, ComingSoonView, type ViewDef } from "../ui/view-tabs";
export { TimelineGrid, TimelineProvider, useTimelineEnabled, toTimelineItems, type TimelineItem } from "../ui/timeline-grid";
export { AiImportButton, type ExtractionCandidate } from "../ui/ai-import-button";
export { AIContextPanel, type ContextSignal } from "../ui/ai-context-panel";
export { AIInsightBanner } from "../ui/ai-insight-banner";
export { AiGatewayProvider, useAiGatewayEnabled } from "../ui/ai-gateway-context";
export { StatusBadge, moneyInr, dateShort, dateTiny, type StatusTone } from "../ui/format";
export { ImportWizard, type WizardField, type ExtractedLineItem } from "../ui/import-wizard";

