/** Times are stored in UTC and shown in the viewer's time zone (FR-SCH-9). */
export function fmtDateTime(d: Date, tz = "UTC"): string {
  try {
    return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(d);
  } catch {
    return d.toISOString();
  }
}

export const fmtDate = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "-");

export const fmtSize = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Only allow in-app back links to the candidate list. */
export function safeBack(from: string | undefined, fallback = "/"): string {
  if (from && (from.startsWith("/?") || from === "/")) return from;
  return fallback;
}

/** Whole days from `d` until now (never negative). */
export const daysSince = (d: Date) => Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
