import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { AiSettingsForm } from "./ai-settings-form";

export default async function AiSettingsPage() {
  const [tenant, session] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  if (!tenant.activeModules.includes("ai-gateway")) {
    return (
      <div className="max-w-2xl text-sm text-muted-foreground">
        AI Gateway module is not enabled for this organization.
      </div>
    );
  }

  const isAdmin =
    session.tenantUser.tenantRole === "owner" ||
    session.tenantUser.tenantRole === "admin";

  const meta = (tenant.metadata ?? {}) as Record<string, unknown>;
  const aiConfig = (meta.aiConfig ?? {}) as {
    baseUrl?: unknown;
    model?: unknown;
    apiKey?: unknown;
  };
  const initialBaseUrl = typeof aiConfig.baseUrl === "string" ? aiConfig.baseUrl : "";
  const initialModel = typeof aiConfig.model === "string" ? aiConfig.model : "";
  const rawKey = typeof aiConfig.apiKey === "string" ? aiConfig.apiKey : "";

  return (
    <div className="max-w-3xl">
      <h2 className="text-lg font-medium text-foreground mb-1">AI Gateway</h2>
      <p className="text-sm text-muted-foreground mb-6">
        Configure the OpenAI-compatible endpoint URL, model name, and API key for AI insights and document extraction.
      </p>
      <AiSettingsForm
        initialBaseUrl={initialBaseUrl}
        initialModel={initialModel}
        initialApiKey={isAdmin ? rawKey : ""}
        initialHasApiKey={rawKey.length > 0}
        isAdmin={isAdmin}
      />
    </div>
  );
}
