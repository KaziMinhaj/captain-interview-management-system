import { describe, expect, it } from "vitest";
import { extensionOf, matchesSignature, mimeForName, safeFileName } from "./files";

const bytes = (...b: number[]) => new Uint8Array(b);

describe("files", () => {
  it("maps allowed extensions and rejects others", () => {
    expect(mimeForName("cv.PDF")).toBe("application/pdf");
    expect(mimeForName("photo.jpeg")).toBe("image/jpeg");
    expect(mimeForName("run.exe")).toBeNull();
    expect(mimeForName("noext")).toBeNull();
    expect(extensionOf("a.b.docx")).toBe("docx");
  });
  it("checks magic bytes against the extension", () => {
    expect(matchesSignature("a.pdf", bytes(0x25, 0x50, 0x44, 0x46, 0x2d))).toBe(true);
    expect(matchesSignature("a.pdf", bytes(0x4d, 0x5a, 0x90))).toBe(false); // exe renamed to .pdf
    expect(matchesSignature("a.png", bytes(0x89, 0x50, 0x4e, 0x47))).toBe(true);
    expect(matchesSignature("a.jpg", bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(true);
    expect(matchesSignature("a.docx", bytes(0x50, 0x4b, 0x03, 0x04))).toBe(true);
    expect(matchesSignature("a.doc", bytes(0xd0, 0xcf, 0x11, 0xe0))).toBe(true);
    expect(matchesSignature("a.txt", bytes(0x68))).toBe(false);
  });
  it("sanitises file names", () => {
    expect(safeFileName("../../etc/passwd")).not.toContain("/");
    expect(safeFileName("my cv (final)!.pdf")).toBe("my cv _final_.pdf");
    expect(safeFileName("")).toBe("file");
  });
});
