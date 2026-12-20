import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authz";

/**
 * Can this user open this candidate (profile, documents)? Decided by the role's
 * "View candidates" permission: ALL, or OWN = the candidate applied to a job the user manages.
 */
export async function canViewCandidate(user: Actor, candidateId: string): Promise<boolean> {
  const scope = user.permissions["candidate.view"];
  if (scope === "ALL") return true;
  if (scope === "OWN") {
    const n = await db.application.count({ where: { candidateId, job: { hiringManagerId: user.id } } });
    return n > 0;
  }
  return false;
}
