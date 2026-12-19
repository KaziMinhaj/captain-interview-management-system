import { describe, expect, it } from "vitest";
import { can, type Action } from "./authz";

type RoleName = "ADMIN" | "RECRUITER" | "HIRING_MANAGER" | "INTERVIEWER";
const u = (role: RoleName) => ({ id: "u", role });

describe("authz matrix (SRS 2.1)", () => {
  it("only admins manage users, templates, audit and hiding remarks", () => {
    for (const a of ["users.manage", "templates.configure", "audit.view", "remark.hide"] as Action[]) {
      expect(can(u("ADMIN"), a)).toBe(true);
      for (const r of ["RECRUITER", "HIRING_MANAGER", "INTERVIEWER"] as const) {
        expect(can(u(r), a, { ownsJob: true, assigned: true })).toBe(false);
      }
    }
  });

  it("recruiters create candidates; hiring managers and interviewers cannot", () => {
    expect(can(u("RECRUITER"), "candidate.write")).toBe(true);
    expect(can(u("HIRING_MANAGER"), "candidate.write", { ownsJob: true })).toBe(false);
    expect(can(u("INTERVIEWER"), "candidate.write", { assigned: true })).toBe(false);
  });

  it("interviewers view candidates only when assigned", () => {
    expect(can(u("INTERVIEWER"), "candidate.view")).toBe(false);
    expect(can(u("INTERVIEWER"), "candidate.view", { assigned: true })).toBe(true);
  });

  it("hiring managers act only on their own jobs", () => {
    for (const a of ["job.write", "candidate.view", "application.move", "decision.record", "reports.view"] as Action[]) {
      expect(can(u("HIRING_MANAGER"), a)).toBe(false);
      expect(can(u("HIRING_MANAGER"), a, { ownsJob: true })).toBe(true);
    }
  });

  it("interviewers see others' scorecards only after submitting their own", () => {
    expect(can(u("INTERVIEWER"), "scorecard.viewOthers")).toBe(false);
    expect(can(u("INTERVIEWER"), "scorecard.viewOthers", { submittedOwn: true })).toBe(true);
  });

  it("admins and recruiters cannot submit scorecards", () => {
    expect(can(u("ADMIN"), "scorecard.submit")).toBe(false);
    expect(can(u("RECRUITER"), "scorecard.submit")).toBe(false);
  });

  it("only admins and own-job hiring managers record decisions", () => {
    expect(can(u("RECRUITER"), "decision.record")).toBe(false);
    expect(can(u("ADMIN"), "decision.record")).toBe(true);
  });
});
