/** Rules for the admin-managed status list. Pure so they can be unit-tested. */
export type StatusKind = "ACTIVE" | "HIRED" | "REJECTED" | "WAITING" | "WITHDRAWN";
export type StatusRow = { id: string; name: string; kind: StatusKind; order: number; used: number };

export const KIND_LABEL: Record<StatusKind, string> = {
  ACTIVE: "Normal",
  HIRED: "Hired",
  REJECTED: "Rejected (reason and comment required)",
  WAITING: "Waiting list (comment, follow-up date)",
  WITHDRAWN: "Withdrawn (reason required)",
};
export const KINDS = Object.keys(KIND_LABEL) as StatusKind[];

const sorted = (rows: StatusRow[]) => [...rows].sort((a, b) => a.order - b.order);

/** New candidates start on the first status, so it must be a normal one. */
const firstIsNormal = (rows: StatusRow[]) => sorted(rows)[0]?.kind === "ACTIVE";

export function checkDelete(all: StatusRow[], target: StatusRow): string | null {
  if (target.used > 0) return `${target.used} candidate record${target.used === 1 ? " uses" : "s use"} this status. Rename it instead, or move them to another status first.`;
  const rest = all.filter((s) => s.id !== target.id);
  if (rest.length === 0) return "At least one status is needed.";
  if (target.kind === "WAITING" && !rest.some((s) => s.kind === "WAITING")) return "Keep at least one Waiting list status; the waiting list depends on it.";
  if (!firstIsNormal(rest)) return "The first status must be a normal one (new candidates start there).";
  return null;
}

export function checkKindChange(all: StatusRow[], target: StatusRow, kind: StatusKind): string | null {
  if (kind === target.kind) return null;
  if (target.used > 0) return "This status is already used by candidates, so its behaviour cannot change. Add a new status instead.";
  const next = all.map((s) => (s.id === target.id ? { ...s, kind } : s));
  if (target.kind === "WAITING" && !next.some((s) => s.kind === "WAITING")) return "Keep at least one Waiting list status; the waiting list depends on it.";
  if (!firstIsNormal(next)) return "The first status must be a normal one (new candidates start there).";
  return null;
}

/** Moving swaps with the neighbour. Returns the neighbour, or an error. */
export function checkMove(all: StatusRow[], target: StatusRow, dir: "up" | "down"): { error: string } | { other: StatusRow } {
  const rows = sorted(all);
  const i = rows.findIndex((s) => s.id === target.id);
  const other = rows[dir === "up" ? i - 1 : i + 1];
  if (!other) return { error: dir === "up" ? "Already first." : "Already last." };
  const swapped = rows.map((s) => (s.id === target.id ? { ...s, order: other.order } : s.id === other.id ? { ...s, order: target.order } : s));
  if (!firstIsNormal(swapped)) return { error: "The first status must be a normal one (new candidates start there)." };
  return { other };
}
