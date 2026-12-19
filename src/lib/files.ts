/** Allowed upload types and content checks (FR-CAN-2, NFR-SEC-5). */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

export const ACCEPT_ATTR = ".pdf,.doc,.docx,.jpg,.jpeg,.png";

export function extensionOf(name: string): string {
  const m = /\.([A-Za-z0-9]+)$/.exec(name.trim());
  return m ? m[1].toLowerCase() : "";
}

export const mimeForName = (name: string): string | null => ALLOWED_TYPES[extensionOf(name)] ?? null;

export function safeFileName(name: string): string {
  const base = name.replace(/[\\/]/g, "_").replace(/[^\w.\- ]+/g, "_").trim().slice(-120);
  return base || "file";
}

const SIGNATURES: Record<string, number[][]> = {
  pdf: [[0x25, 0x50, 0x44, 0x46]], // %PDF
  png: [[0x89, 0x50, 0x4e, 0x47]],
  jpg: [[0xff, 0xd8, 0xff]],
  jpeg: [[0xff, 0xd8, 0xff]],
  docx: [[0x50, 0x4b, 0x03, 0x04]], // zip container
  doc: [[0xd0, 0xcf, 0x11, 0xe0]], // OLE2
};

/** True when the first bytes match the signature expected for the extension. */
export function matchesSignature(name: string, head: Uint8Array): boolean {
  const sigs = SIGNATURES[extensionOf(name)];
  if (!sigs) return false;
  return sigs.some((sig) => sig.every((b, i) => head[i] === b));
}

export const isInlinePreviewable = (mime: string) => mime === "application/pdf" || mime.startsWith("image/");
