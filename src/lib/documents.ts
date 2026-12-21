import "server-only";
import type { DocumentType } from "@/generated/prisma/enums";
import { MAX_FILE_BYTES, extensionOf, matchesSignature, mimeForName, safeFileName } from "@/lib/files";
import { openFile, readAll, readHead } from "@/lib/storage";

/** A profile has one and only one CV. Throws a message the user can act on. */
export function assertSingleCv(docs: { type: DocumentType }[], existingCvs: number) {
  const incoming = docs.filter((d) => d.type === "CV").length;
  if (incoming > 1) throw new Error("A profile can have only one CV. Set the other files to a different type.");
  if (incoming === 1 && existingCvs > 0) throw new Error("This profile already has a CV. Remove it first to upload a new one.");
}

export type UploadedItem = { key: string; name: string; type: DocumentType };

export type VerifiedDocument = {
  blobKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  type: DocumentType;
  /** Extracted text for CV search (FR-LST-6). Null for images and unreadable files. */
  text: string | null;
};

const MAX_TEXT = 200_000;

/** Best-effort text extraction from PDF and DOCX. Never throws: search just misses that file. */
export async function extractText(key: string): Promise<string | null> {
  const ext = extensionOf(key);
  if (ext !== "pdf" && ext !== "docx") return null;
  try {
    const buf = await readAll(key);
    if (!buf) return null;
    let text = "";
    if (ext === "pdf") {
      const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      text = (await pdfText(pdf, { mergePages: true })).text;
    } else {
      const mammoth = await import("mammoth");
      text = (await mammoth.extractRawText({ buffer: buf })).value;
    }
    text = text.replace(/\u0000/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
    return text || null;
  } catch {
    return null;
  }
}

const TYPES: DocumentType[] = ["CV", "CERTIFICATE", "ID_COPY", "OFFER_LETTER", "OTHER"];

export function parseUploadedItems(raw: FormDataEntryValue | null): UploadedItem[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(String(raw));
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((x) => x && typeof x.key === "string" && typeof x.name === "string")
      .map((x) => ({ key: x.key, name: x.name, type: TYPES.includes(x.type) ? x.type : "CV" }));
  } catch {
    return [];
  }
}

/**
 * Confirms each uploaded file really exists in storage, is within size, has an allowed
 * extension and matching file signature (NFR-SEC-5). Throws a user-readable Error.
 */
export async function verifyUploads(items: UploadedItem[]): Promise<VerifiedDocument[]> {
  const out: VerifiedDocument[] = [];
  for (const it of items) {
    if (!it.key.startsWith("cv/") || it.key.includes("..")) throw new Error(`"${it.name}" was not uploaded correctly.`);
    const mime = mimeForName(it.key) ?? mimeForName(it.name);
    if (!mime || !extensionOf(it.key)) throw new Error(`"${it.name}" is not an allowed file type.`);
    const file = await openFile(it.key);
    if (!file) throw new Error(`"${it.name}" was not uploaded correctly.`);
    const size = file.size;
    await file.stream.cancel().catch(() => {});
    if (size > MAX_FILE_BYTES) throw new Error(`"${it.name}" is larger than 10 MB.`);
    const head = await readHead(it.key, 8);
    if (!head || !matchesSignature(it.key, head)) throw new Error(`"${it.name}" does not look like a real ${extensionOf(it.key).toUpperCase()} file.`);
    out.push({ blobKey: it.key, fileName: safeFileName(it.name), mimeType: mime, sizeBytes: size, type: it.type, text: await extractText(it.key) });
  }
  return out;
}
