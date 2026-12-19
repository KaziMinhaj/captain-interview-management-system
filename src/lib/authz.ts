import type { Role } from "@/generated/prisma/enums";

/**
 * Single permission policy built from SRS section 2.1.
 * "own" capabilities are decided by the caller-supplied resource context.
 */
export type Action =
  | "users.manage"
  | "templates.configure"
  | "job.write"
  | "candidate.write"
  | "candidate.view"
  | "application.move"
  | "interview.schedule"
  | "scorecard.submit"
  | "scorecard.viewOthers"
  | "decision.record"
  | "reports.view"
  | "audit.view"
  | "remark.hide";

export type Actor = { id: string; role: Role };

/** What the actor's relationship to the record is. Only needed for "own" rules. */
export type Resource = {
  /** Actor is the hiring manager of the related job. */
  ownsJob?: boolean;
  /** Actor is assigned as interviewer on the related candidate/interview. */
  assigned?: boolean;
  /** Actor has already submitted their own scorecard. */
  submittedOwn?: boolean;
};

type Rule = boolean | ((r: Resource) => boolean);

const own = (r: Resource) => !!r.ownsJob;
const assigned = (r: Resource) => !!r.assigned;

const MATRIX: Record<Action, Record<Role, Rule>> = {
  "users.manage": { ADMIN: true, RECRUITER: false, HIRING_MANAGER: false, INTERVIEWER: false },
  "templates.configure": { ADMIN: true, RECRUITER: false, HIRING_MANAGER: false, INTERVIEWER: false },
  "job.write": { ADMIN: true, RECRUITER: true, HIRING_MANAGER: own, INTERVIEWER: false },
  "candidate.write": { ADMIN: true, RECRUITER: true, HIRING_MANAGER: false, INTERVIEWER: false },
  "candidate.view": {
    ADMIN: true,
    RECRUITER: true,
    HIRING_MANAGER: own,
    INTERVIEWER: assigned,
  },
  "application.move": { ADMIN: true, RECRUITER: true, HIRING_MANAGER: own, INTERVIEWER: false },
  "interview.schedule": { ADMIN: true, RECRUITER: true, HIRING_MANAGER: own, INTERVIEWER: false },
  "scorecard.submit": {
    ADMIN: false,
    RECRUITER: false,
    HIRING_MANAGER: own,
    INTERVIEWER: assigned,
  },
  "scorecard.viewOthers": {
    ADMIN: true,
    RECRUITER: true,
    HIRING_MANAGER: own,
    INTERVIEWER: (r) => !!r.submittedOwn,
  },
  "decision.record": { ADMIN: true, RECRUITER: false, HIRING_MANAGER: own, INTERVIEWER: false },
  "reports.view": { ADMIN: true, RECRUITER: true, HIRING_MANAGER: own, INTERVIEWER: false },
  "audit.view": { ADMIN: true, RECRUITER: false, HIRING_MANAGER: false, INTERVIEWER: false },
  "remark.hide": { ADMIN: true, RECRUITER: false, HIRING_MANAGER: false, INTERVIEWER: false },
};

export function can(actor: Actor, action: Action, resource: Resource = {}): boolean {
  const rule = MATRIX[action][actor.role];
  return typeof rule === "function" ? rule(resource) : rule;
}

export class ForbiddenError extends Error {
  constructor(action: Action) {
    super(`Forbidden: ${action}`);
    this.name = "ForbiddenError";
  }
}

/** Throws unless allowed. Use at the top of every server action and route handler. */
export function assertCan(actor: Actor, action: Action, resource: Resource = {}): void {
  if (!can(actor, action, resource)) throw new ForbiddenError(action);
}
