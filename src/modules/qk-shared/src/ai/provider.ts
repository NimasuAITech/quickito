// Pluggable AI provider seam. The app does not call the platform AI gateway
// directly — it goes through callModel() so the backend can be a self-hosted
// local model, the platform gateway, or nothing (graceful placeholder).
//
// Backend is chosen by env (read lazily, never at import — @nimasu/config
// validates LITELLM_* strictly and would throw if imported with them unset):
//   QK_AI_MODE=local    → POST to an OpenAI-compatible local server
//                         (Ollama / LM Studio / vLLM) at QK_AI_BASE_URL.
//   QK_AI_MODE=gateway  → delegate to @nimasu/platform-ai-gateway chat().
//   unset / "off"       → aiAvailable:false placeholder.
//
// Text-only for now (matches the gateway + typical local servers). This module
// is server-only (used from API routes); do not import it into client code.

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CallModelResult {
  /** Raw text the model returned ("" when unavailable). */
  content: string;
  /** False when no model endpoint is configured or the call failed. */
  aiAvailable: boolean;
  /** Human-readable reason when aiAvailable is false. */
  note?: string;
}

type Mode = "local" | "gateway" | "off";

function resolveMode(opts?: Pick<CallModelOpts, "baseUrl" | "apiKey">): Mode {
  const explicit = (process.env.QK_AI_MODE ?? "").toLowerCase();
  if (explicit === "local" || explicit === "gateway" || explicit === "off") return explicit;
  // Default to gateway whenever gateway or tenant AI config is available; fall back to local if only QK_AI_BASE_URL is set.
  if (process.env.LITELLM_BASE_URL || opts?.baseUrl || opts?.apiKey) return "gateway";
  if (process.env.QK_AI_BASE_URL) return "local";
  return "gateway";
}

export interface CallModelOpts {
  tenantId: string;
  moduleId: string;
  userId?: string | undefined;
  /** Optional per-tenant endpoint URL override (from AI Gateway settings). */
  baseUrl?: string | undefined;
  /** Optional per-tenant model override (from AI Gateway settings). */
  model?: string | undefined;
  /** Optional per-tenant API key override (from AI Gateway settings). */
  apiKey?: string | undefined;
  /** Lower = more deterministic; extraction wants ~0. */
  temperature?: number;
  maxTokens?: number;
}

export async function callModel(
  messages: ChatMessage[],
  opts: CallModelOpts
): Promise<CallModelResult> {
  const mode = resolveMode(opts);
  if (mode === "off") {
    return { content: "", aiAvailable: false, note: "No AI model configured (set QK_AI_MODE + endpoint)." };
  }

  try {
    if (mode === "local") {
      return await callLocal(messages, opts);
    }
    return await callGateway(messages, opts);
  } catch (err) {
    const note = err instanceof Error ? err.message : "AI request failed";
    return { content: "", aiAvailable: false, note };
  }
}

// OpenAI-compatible /v1/chat/completions against a local server.
async function callLocal(messages: ChatMessage[], opts: CallModelOpts): Promise<CallModelResult> {
  const baseUrl = process.env.QK_AI_BASE_URL;
  if (!baseUrl) throw new Error("QK_AI_BASE_URL is not set");
  const model = opts.model || process.env.QK_AI_MODEL || "llama3.1:8b-instruct";
  const apiKey = opts.apiKey || process.env.QK_AI_API_KEY; // optional for most local servers

  const cleanBase = baseUrl.replace(/\/$/, "");
  const hasPath = /^https?:\/\/[^/]+\/.+/.test(cleanBase);
  const endpoint = hasPath
    ? `${cleanBase}/chat/completions`
    : `${cleanBase}/v1/chat/completions`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: opts.temperature ?? 0,
      ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
      stream: false,
    }),
  });
  if (!res.ok) {
    throw new Error(`Local model returned ${res.status}`);
  }
  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = json.choices?.[0]?.message?.content ?? "";
  return { content, aiAvailable: true };
}

// Delegate to the platform gateway. Imported dynamically so a missing LITELLM
// env can't throw at module load — only inside this branch, and it's caught.
async function callGateway(messages: ChatMessage[], opts: CallModelOpts): Promise<CallModelResult> {
  const model = (opts.model || process.env.LITELLM_MODEL || process.env.QK_AI_MODEL || "gpt-4o-mini") as never;
  const customBaseUrl = opts.baseUrl || (opts.apiKey ? process.env.LITELLM_BASE_URL : undefined);
  if (customBaseUrl) {
    const cleanBase = customBaseUrl.replace(/\/$/, "");
    const hasPath = /^https?:\/\/[^/]+\/.+/.test(cleanBase);
    const endpoint = hasPath ? `${cleanBase}/chat/completions` : `${cleanBase}/v1/chat/completions`;
    const apiKey = opts.apiKey || process.env.LITELLM_API_KEY;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: opts.temperature ?? 0,
        ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
        stream: false,
      }),
    });
    if (!res.ok) {
      throw new Error(`AI gateway returned ${res.status}`);
    }
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return { content: json.choices?.[0]?.message?.content ?? "", aiAvailable: true };
  }
  if (!process.env.LITELLM_BASE_URL) {
    return { content: "", aiAvailable: false, note: "No AI gateway URL configured." };
  }
  const { chat } = await import("@nimasu/platform-ai-gateway");
  const response = await chat(opts.tenantId, messages, {
    model,
    moduleId: opts.moduleId,
    ...(opts.userId ? { userId: opts.userId } : {}),
  });
  return { content: response.content ?? "", aiAvailable: true };
}

