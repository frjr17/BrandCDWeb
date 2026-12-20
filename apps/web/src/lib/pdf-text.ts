import "server-only";
import { extractText, getDocumentProxy } from "unpdf";

export const MAX_PDF_BYTES = 8 * 1024 * 1024;
/** Text of an uploaded PDF (untrusted bytes). Throws on bad or oversized files; scanned PDFs return "" (no OCR yet). */
export async function pdfToText(base64: string): Promise<string> {
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length === 0 || bytes.length > MAX_PDF_BYTES) throw new Error("pdf-size");
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") throw new Error("pdf-invalid");
  const doc = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(doc, { mergePages: true });
  return text.replace(/\s+\n/g, "\n").trim();
}
