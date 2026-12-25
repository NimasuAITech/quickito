import type { ChatMessage } from "./provider";
import type { ExtractionSchema, FieldSpec } from "./extraction-schemas";

const MAX_DOC_CHARS = 12_000;

function describeField(f: FieldSpec): string {
  if (f.type === "lineItems" && f.itemShape) {
    const shape = f.itemShape.map((s) => `${s.key} (${s.type}${s.hint ? `, ${s.hint}` : ""})`).join(", ");
    return `- "${f.key}": array of objects, each with { ${shape} } — ${f.label}`;
  }
  return `- "${f.key}": ${f.type}${f.required ? " (required)" : ""} — ${f.label}${f.hint ? ` (${f.hint})` : ""}`;
}

/**
 * Builds a strict-JSON extraction prompt. The model is told to return ONLY a
 * JSON object matching the schema keys — no prose, no code fences. Missing
 * values must be null/omitted rather than guessed. Document text is truncated
 * to keep within token limits (truncation is flagged back via warnings in the
 * route, not here).
 */
export function buildExtractionPrompt(
  schema: ExtractionSchema,
  documentText: string
): { messages: ChatMessage[]; truncated: boolean } {
  const truncated = documentText.length > MAX_DOC_CHARS;
  const text = truncated ? documentText.slice(0, MAX_DOC_CHARS) : documentText;

  const fieldLines = schema.fields.map(describeField).join("\n");

  const system = [
    "You are a precise data-extraction engine for a manufacturing ERP.",
    "Extract the requested fields from the supplied document.",
    "Return ONLY a single JSON object — no explanation, no markdown, no code fences.",
    "Use null for any field you cannot find. Do NOT invent values.",
    "Dates must be ISO 8601 (YYYY-MM-DD). Numbers must be plain numbers, no currency symbols or thousands separators.",
  ].join(" ");

  const user = [
    `Document type: ${schema.label}.`,
    "",
    "Extract these fields:",
    fieldLines,
    "",
    "Return a JSON object whose keys are exactly the field keys above.",
    "",
    "--- DOCUMENT START ---",
    text,
    "--- DOCUMENT END ---",
  ].join("\n");

  return {
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    truncated,
  };
}

