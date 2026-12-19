import { describe, expect, it } from "vitest";
import { validateStatusChange } from "./applications";

describe("validateStatusChange", () => {
  it("rejecting needs a reason and a comment", () => {
    expect(validateStatusChange({ kind: "REJECTED" }).ok).toBe(false);
    expect(validateStatusChange({ kind: "REJECTED", reasonId: "r" }).ok).toBe(false);
    expect(validateStatusChange({ kind: "REJECTED", reasonId: "r", comment: "  " }).ok).toBe(false);
    expect(validateStatusChange({ kind: "REJECTED", reasonId: "r", comment: "No fit" }).ok).toBe(true);
  });
  it("withdrawing needs a reason only", () => {
    expect(validateStatusChange({ kind: "WITHDRAWN" }).ok).toBe(false);
    expect(validateStatusChange({ kind: "WITHDRAWN", reasonId: "r" }).ok).toBe(true);
  });
  it("waiting list needs a comment; follow-up is optional and date-checked", () => {
    expect(validateStatusChange({ kind: "WAITING" }).ok).toBe(false);
    expect(validateStatusChange({ kind: "WAITING", comment: "Hold" }).ok).toBe(true);
    expect(validateStatusChange({ kind: "WAITING", comment: "Hold", followUpDate: "2027-02-01" }).ok).toBe(true);
    expect(validateStatusChange({ kind: "WAITING", comment: "Hold", followUpDate: "soon" }).ok).toBe(false);
  });
  it("follow-up date is rejected on other statuses", () => {
    expect(validateStatusChange({ kind: "ACTIVE", followUpDate: "2027-02-01" }).ok).toBe(false);
  });
  it("active and hired moves need nothing", () => {
    expect(validateStatusChange({ kind: "ACTIVE" }).ok).toBe(true);
    expect(validateStatusChange({ kind: "HIRED" }).ok).toBe(true);
  });
});
