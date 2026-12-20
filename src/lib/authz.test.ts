import { describe, expect, it } from "vitest";
import { assertCan, can, hasAny, ForbiddenError } from "./authz";
import { ACTIONS, DEFAULT_ROLES, isAction, isScoped } from "./permissions";

const role = (key: string) => {
  const r = DEFAULT_ROLES.find((d) => d.key === key)!;
  return { id: "u", permissions: r.permissions };
};

describe("default roles", () => {
  it("admin holds every permission for all records", () => {
    for (const a of ACTIONS) expect(can(role("ADMIN"), a)).toBe(true);
  });

  it("recruiters manage candidates and positions but not users, roles, lists or audit", () => {
    for (const a of ["candidate.view", "candidate.create", "candidate.edit", "candidate.export", "waiting.view", "job.create"] as const) {
      expect(can(role("RECRUITER"), a)).toBe(true);
    }
    for (const a of ["users.manage", "roles.manage", "lists.manage", "audit.view", "remark.hide"] as const) {
      expect(can(role("RECRUITER"), a)).toBe(false);
    }
  });

  it("hiring managers act only on their own jobs", () => {
    for (const a of ["candidate.view", "application.move", "job.edit"] as const) {
      expect(can(role("HIRING_MANAGER"), a)).toBe(false);
      expect(can(role("HIRING_MANAGER"), a, { ownsJob: true })).toBe(true);
    }
    expect(can(role("HIRING_MANAGER"), "candidate.create", { ownsJob: true })).toBe(false);
  });

  it("interviewers view candidates only when assigned", () => {
    expect(can(role("INTERVIEWER"), "candidate.view")).toBe(false);
    expect(can(role("INTERVIEWER"), "candidate.view", { assigned: true })).toBe(true);
    expect(can(role("INTERVIEWER"), "candidate.edit", { assigned: true })).toBe(false);
  });

  it("only scoped permissions are given an OWN scope", () => {
    for (const r of DEFAULT_ROLES) {
      for (const [a, scope] of Object.entries(r.permissions)) {
        expect(isAction(a)).toBe(true);
        if (scope === "OWN") expect(isScoped(a as never)).toBe(true);
      }
    }
  });
});

describe("custom permissions", () => {
  it("no permission means no access, whatever the resource", () => {
    const nobody = { id: "u", permissions: {} };
    expect(can(nobody, "candidate.view", { ownsJob: true, assigned: true })).toBe(false);
    expect(hasAny(nobody, "candidate.view")).toBe(false);
  });

  it("a role can mix actions, e.g. edit but not add candidates", () => {
    const editor = { id: "u", permissions: { "candidate.view": "ALL", "candidate.edit": "ALL" } as const };
    expect(can(editor, "candidate.edit")).toBe(true);
    expect(can(editor, "candidate.create")).toBe(false);
  });

  it("assertCan throws ForbiddenError", () => {
    expect(() => assertCan({ id: "u", permissions: {} }, "users.manage")).toThrow(ForbiddenError);
  });
});
