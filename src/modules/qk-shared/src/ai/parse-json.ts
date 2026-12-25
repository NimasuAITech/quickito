import type { ExtractionSchema, FieldSpec } from "./extraction-schemas";

export interface ParsedCandidate {
  fields: Record<string, unknown>;
  warnings: string[];
}

// Strip ```json fences / surrounding prose and return the first {...} blob.
function extractJsonBlob(raw: string): string | null {
  const trimmed = raw.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1]!.trim() : trimmed;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  return body.slice(start, end + 1);
}

function coerceScalar(value: unknown, type: FieldSpec["type"]): unknown {
  if (value == null) return null;
  if (type === "number") {
    if (typeof value === "number") return value;
    const n = Number(String(value).replace(/[^0-9.\-]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  if (type === "date") {
    const d = new Date(String(value));
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  return String(value);
}

/**
 * Defensively parses a model response into a schema-shaped candidate. Never
 * throws: on bad/absent JSON it returns empty fields + a warning. Validates and
 * coerces each known field, drops unknown keys, and keeps partial results.
 */
export function safeParseCandidate(raw: string, schema: ExtractionSchema): ParsedCandidate {
  const warnings: string[] = [];
  const fields: Record<string, unknown> = {};

  const blob = raw ? extractJsonBlob(raw) : null;
  if (!blob) {
    return { fields, warnings: ["The model did not return readable JSON; please fill the form manually."] };
  }

  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(blob) as Record<string, unknown>;
  } catch {
    return { fields, warnings: ["Could not parse the AI response; please fill the form manually."] };
  }

  for (const spec of schema.fields) {
    const value = obj[spec.key];
    if (value == null) {
      if (spec.required) warnings.push(`Could not find "${spec.label}".`);
      continue;
    }
    if (spec.type === "lineItems") {
      if (!Array.isArray(value)) {
        warnings.push(`"${spec.label}" was not a list; skipped.`);
        continue;
      }
      const shape = spec.itemShape ?? [];
      const rows = value
        .filter((r) => r && typeof r === "object")
        .map((r) => {
          const row: Record<string, unknown> = {};
          for (const s of shape) {
            row[s.key] = coerceScalar((r as Record<string, unknown>)[s.key], s.type);
          }
          return row;
        })
        // Drop fully-empty rows.
        .filter((r) => Object.values(r).some((v) => v != null && v !== ""));
      if (rows.length > 0) fields[spec.key] = rows;
      continue;
    }
    const coerced = coerceScalar(value, spec.type);
    if (coerced != null && coerced !== "") fields[spec.key] = coerced;
    else if (spec.required) warnings.push(`Could not read "${spec.label}".`);
  }

  if (Object.keys(fields).length === 0 && warnings.length === 0) {
    warnings.push("No fields could be extracted from this document.");
  }

  return { fields, warnings };
}

