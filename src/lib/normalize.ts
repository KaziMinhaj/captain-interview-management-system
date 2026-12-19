/**
 * Contact normalisation for duplicate detection (FR-CVI-4, FR-CAN-4).
 * Phones compare by their last 10 digits, so "+92 300-1234567", "0300 1234567"
 * and "3001234567" all match. Spaces, dashes, brackets and country code are ignored.
 */
export function normalizePhone(raw: string | null | undefined): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length < 7) return null;
  return digits.slice(-10);
}

export function normalizeEmail(raw: string | null | undefined): string | null {
  const e = (raw ?? "").trim().toLowerCase();
  return e.includes("@") ? e : null;
}
