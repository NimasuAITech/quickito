// Thin vertical re-export over @nimasu/platform-ai-gateway's tenant-scoped
// AI provider so all Quickito AI routes share the platform implementation.
export {
  callTenantModel as callModel,
  type TenantAiMessage as ChatMessage,
  type CallTenantModelOpts as CallModelOpts,
  type CallTenantModelResult as CallModelResult,
} from "@nimasu/platform-ai-gateway";
