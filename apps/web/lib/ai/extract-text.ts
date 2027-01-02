// Server-only document → plain text extraction. Parsers are dynamically
// imported so they never enter the client bundle and only load when used.
// Supports text PDFs, Excel/CSV, and DOCX. Scanned/image PDFs are not
// supported this pass (no OCR/vision) — flagged via a warning.

export interface ExtractTextResult {
  text: string;
  warnings: string[];
}

function ext(filename: string): string {
  const m = filename.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1]! : "";
}

export async function extractText(
  buf: Buffer,
  mimeType: string,
  filename: string
): Promise<ExtractTextResult> {
  const warnings: string[] = [];
  const e = ext(filename);
  const mime = (mimeType || "").toLowerCase();

  // PDF
  if (mime.includes("pdf") || e === "pdf") {
    const { extractText: pdfExtract, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await pdfExtract(pdf, { mergePages: true });
    const joined = Array.isArray(text) ? text.join("\n") : text;
    if (!joined || joined.trim().length < 10) {
      warnings.push(
        "This looks like a scanned or image-only PDF — text couldn't be read. Scanned documents aren't supported yet; please enter the details manually."
      );
    }
    return { text: joined ?? "", warnings };
  }

  // Excel / CSV
  if (
    mime.includes("spreadsheet") ||
    mime.includes("excel") ||
    mime.includes("csv") ||
    ["xlsx", "xls", "csv"].includes(e)
  ) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(buf, { type: "buffer" });
    const parts: string[] = [];
    for (const name of wb.SheetNames) {
      const sheet = wb.Sheets[name];
      if (!sheet) continue;
      const csv = XLSX.utils.sheet_to_csv(sheet);
      parts.push(`# Sheet: ${name}\n${csv}`);
    }
    return { text: parts.join("\n\n"), warnings };
  }

  // DOC / DOCX
  if (mime.includes("word") || mime.includes("officedocument.wordprocessing") || e === "docx" || e === "doc") {
    try {
      const mammoth = await import("mammoth");
      const { value } = await mammoth.extractRawText({ buffer: buf });
      if (value && value.trim().length > 0) {
        return { text: value, warnings };
      }
    } catch {
      // Legacy binary .doc fallback below
    }
    const raw = buf.toString("utf8").replace(/[^\x20-\x7E\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim();
    if (!raw) {
      warnings.push("Could not extract readable text from .doc file. Try saving as .docx, .txt, or .xlsx.");
    }
    return { text: raw, warnings };
  }

  // Plain text fallback
  if (mime.startsWith("text/") || ["txt", "md"].includes(e)) {
    return { text: buf.toString("utf8"), warnings };
  }

  // Images / unknown
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "tiff"].includes(e)) {
    return {
      text: "",
      warnings: [
        "Image/scanned documents aren't supported yet (no OCR). Please upload a text PDF, Excel/CSV, or DOCX, or enter the details manually.",
      ],
    };
  }

  return {
    text: "",
    warnings: [`Unsupported file type "${e || mime || "unknown"}". Use a text PDF, Excel/CSV, or DOCX.`],
  };
}

