import type { StageKind } from "@/generated/prisma/enums";

/**
 * Rules for moving an application to a stage (FR-PIP-3, FR-PRO-5, FR-WAI-1).
 * Pure so it can be unit-tested and reused by intake, profile and bulk moves.
 */
export type StatusInput = {
  kind: StageKind;
  comment?: string | null;
  reasonId?: string | null;
  followUpDate?: string | null; // yyyy-mm-dd
};

export type StatusCheck = { ok: true } | { ok: false; error: string };

export function validateStatusChange(i: StatusInput): StatusCheck {
  const comment = (i.comment ?? "").trim();
  if ((i.kind === "REJECTED" || i.kind === "WITHDRAWN") && !i.reasonId) {
    return { ok: false, error: "Choose a reason." };
  }
  if ((i.kind === "REJECTED" || i.kind === "WAITING") && !comment) {
    return { ok: false, error: "A comment is required for Rejected and Waiting list." };
  }
  if (i.followUpDate && !/^\d{4}-\d{2}-\d{2}$/.test(i.followUpDate)) {
    return { ok: false, error: "Follow-up date is not valid." };
  }
  if (i.followUpDate && i.kind !== "WAITING") {
    return { ok: false, error: "A follow-up date only applies to the waiting list." };
  }
  return { ok: true };
}
