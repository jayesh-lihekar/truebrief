import { describe, it, expect } from "vitest";
import { CHANGE_TYPES } from "../../src/shared/constants.js";
import { classifyChange } from "../../src/engine/changeTypes.js";

const cases = [
  {
    name: "added",
    before: { label: "missing", value: null },
    after: { label: "confirmed", value: "INR 50000" },
  },
  {
    name: "updated",
    before: { label: "confirmed", value: "INR 40000" },
    after: { label: "confirmed", value: "INR 50000" },
  },
  {
    name: "resolved",
    before: { label: "unclear", value: "Approx. INR 50000" },
    after: { label: "confirmed", value: "INR 50000" },
  },
  {
    name: "became_conflicting",
    before: { label: "confirmed", value: "INR 40000" },
    after: { label: "conflicting", value: null },
  },
  {
    name: "conflict_resolved",
    before: { label: "conflicting", value: null },
    after: { label: "confirmed", value: "INR 50000" },
  },
  {
    name: "removed",
    before: { label: "confirmed", value: "INR 50000" },
    after: { label: "missing", value: null },
  },
];

describe("CHANGE_TYPES contract", () => {
  it("contains exactly six supported types", () => {
    expect([...CHANGE_TYPES]).toEqual([
      "added",
      "updated",
      "resolved",
      "became_conflicting",
      "conflict_resolved",
      "removed",
    ]);
  });
});

describe("classifyChange", () => {
  it.each(cases)(
    "classifies $name correctly",
    ({ name, before, after }) => {
      expect(classifyChange(before, after)).toBe(name);
    }
  );

  it("returns null when nothing changes", () => {
    expect(
      classifyChange(
        { label: "confirmed", value: "INR 50000" },
        { label: "confirmed", value: "INR 50000" }
      )
    ).toBeNull();
  });

  it("ignores whitespace and case-only differences", () => {
    expect(
      classifyChange(
        { label: "confirmed", value: "INR 50000" },
        { label: "confirmed", value: " inr   50000 " }
      )
    ).toBeNull();
  });

  it("classifies other status transitions as updated", () => {
    expect(
      classifyChange(
        { label: "missing", value: null },
        { label: "unclear", value: "Needs confirmation" }
      )
    ).toBe("updated");
  });
});