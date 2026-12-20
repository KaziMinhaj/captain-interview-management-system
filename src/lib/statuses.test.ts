import { describe, expect, it } from "vitest";
import { checkDelete, checkKindChange, checkMove, type StatusRow } from "./statuses";

const rows = (): StatusRow[] => [
  { id: "a", name: "Applied", kind: "ACTIVE", order: 1, used: 3 },
  { id: "i", name: "Interviewed", kind: "ACTIVE", order: 2, used: 0 },
  { id: "h", name: "Hired", kind: "HIRED", order: 3, used: 0 },
  { id: "w", name: "Waiting list", kind: "WAITING", order: 4, used: 0 },
];
const get = (id: string) => rows().find((r) => r.id === id)!;

describe("status rules", () => {
  it("cannot delete a status that candidates use", () => {
    expect(checkDelete(rows(), get("a"))).toMatch(/3 candidate records/);
    expect(checkDelete(rows(), get("i"))).toBeNull();
  });

  it("keeps at least one waiting-list status", () => {
    expect(checkDelete(rows(), get("w"))).toMatch(/Waiting list/);
    const two = [...rows(), { id: "w2", name: "Parked", kind: "WAITING" as const, order: 5, used: 0 }];
    expect(checkDelete(two, two[3])).toBeNull();
  });

  it("keeps a normal status first", () => {
    const r = rows();
    r[0].used = 0;
    expect(checkDelete(r, r[0])).toBeNull(); // Interviewed (normal) becomes first
    expect(checkMove(rows(), get("h"), "up")).toEqual({ other: get("i") });
    const hiredFirst = rows();
    expect(checkMove(hiredFirst, hiredFirst[1], "up")).toEqual({ other: hiredFirst[0] });
    expect(checkKindChange(rows(), { ...get("a"), used: 0 }, "HIRED")).toMatch(/first status/);
  });

  it("cannot change the behaviour of a used status", () => {
    expect(checkKindChange(rows(), get("a"), "REJECTED")).toMatch(/already used/);
    expect(checkKindChange(rows(), get("a"), "ACTIVE")).toBeNull();
    expect(checkKindChange(rows(), get("w"), "ACTIVE")).toMatch(/Waiting list/);
  });

  it("move reports edges", () => {
    expect(checkMove(rows(), get("a"), "up")).toEqual({ error: "Already first." });
    expect(checkMove(rows(), get("w"), "down")).toEqual({ error: "Already last." });
  });
});
