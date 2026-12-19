import "server-only";
import { db } from "@/lib/db";
import { can, type Actor } from "@/lib/authz";

/**
 * Can this user open this candidate (profile, documents)? FR-PRO / SRS 2.1:
 * admin and recruiter always; hiring manager when they own a job the candidate applied to;
 * interviewer only when assigned to an interview (assignments arrive in Phase 2).
 */
export async function canViewCandidate(user: Actor, candidateId: string): Promise<boolean> {
  if (can(user, "candidate.view", { ownsJob: false, assigned: false })) return true;
  if (user.role === "HIRING_MANAGER") {
    const n = await db.application.count({ where: { candidateId, job: { hiringManagerId: user.id } } });
    return can(user, "candidate.view", { ownsJob: n > 0 });
  }
  return false;
}
