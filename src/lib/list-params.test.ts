import { describe, expect, it } from "vitest";
import { parseListParams } from "./list-params";

describe("parseListParams", () => {
  it("uses safe defaults: newest apply date first, page 1", () => {
    const p = parseListParams({});
    expect(p).toMatchObject({ q: "", sort: "applyDate", dir: "desc", page: 1, status: "", from: "", to: "" });
  });
  it("ignores unknown sort columns (no SQL injection through sort)", () => {
    expect(parseListParams({ sort: 'name"; DROP TABLE "User";--' }).sort).toBe("applyDate");
    expect(parseListParams({ sort: "phone", dir: "asc" })).toMatchObject({ sort: "phone", dir: "asc" });
  });
  it("drops invalid dates and clamps page", () => {
    expect(parseListParams({ from: "yesterday", to: "2027-01-31" })).toMatchObject({ from: "", to: "2027-01-31" });
    expect(parseListParams({ page: "-4" }).page).toBe(1);
    expect(parseListParams({ page: "abc" }).page).toBe(1);
    expect(parseListParams({ page: "3" }).page).toBe(3);
  });
  it("trims and caps the search text, takes the first of repeated params", () => {
    expect(parseListParams({ q: "  kubernetes  " }).q).toBe("kubernetes");
    expect(parseListParams({ q: "x".repeat(500) }).q).toHaveLength(100);
    expect(parseListParams({ status: ["Applied", "Hired"] }).status).toBe("Applied");
  });
});
