import { type Action, type PermissionMap } from "@/lib/permissions";

export type { Action } from "@/lib/permissions";

/**
 * Permissions are data: each role holds a set of actions, each either for ALL records or
 * only OWN ones (jobs the user manages, candidates assigned to them). Admins edit them on
 * the Roles screen; this file only evaluates them.
 */
export type Actor = { id: string; permissions: PermissionMap };

/** What the actor's relationship to the record is. Only needed for OWN-scoped permissions. */
export type Resource = {
  /** Actor is the hiring manager of the related job. */
  ownsJob?: boolean;
  /** Actor is assigned as interviewer on the related candidate/interview. */
  assigned?: boolean;
};

export function can(actor: Actor, action: Action, resource: Resource = {}): boolean {
  const scope = actor.permissions[action];
  if (scope === "ALL") return true;
  if (scope === "OWN") return !!(resource.ownsJob || resource.assigned);
  return false;
}

/** Holds the permission at all (for menus), whatever the scope. */
export const hasAny = (actor: Actor, action: Action) => !!actor.permissions[action];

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
