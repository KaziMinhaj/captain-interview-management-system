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
  it("active and hired moves need nothing", () => {
    expect(validateStatusChange({ kind: "ACTIVE" }).ok).toBe(true);
    expect(validateStatusChange({ kind: "HIRED" }).ok).toBe(true);
  });
});
