import { describe, expect, it } from "vitest";
import { normalizeEmail, normalizePhone } from "./normalize";

describe("normalizePhone", () => {
  it("matches the same number written in different ways", () => {
    const variants = ["+92 300 1234567", "0300-1234567", "(300) 123 4567", "00923001234567", "3001234567"];
    const set = new Set(variants.map(normalizePhone));
    expect([...set]).toEqual(["3001234567"]);
  });
  it("returns null for empty or too-short input", () => {
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone("12-34")).toBeNull();
  });
  it("keeps different numbers different", () => {
    expect(normalizePhone("0300 1234567")).not.toBe(normalizePhone("0300 1234568"));
  });
});

describe("normalizeEmail", () => {
  it("lowercases and trims", () => {
    expect(normalizeEmail("  Jane.Doe@Example.COM ")).toBe("jane.doe@example.com");
  });
  it("returns null when not an email", () => {
    expect(normalizeEmail("")).toBeNull();
    expect(normalizeEmail("nope")).toBeNull();
    expect(normalizeEmail(undefined)).toBeNull();
  });
});
