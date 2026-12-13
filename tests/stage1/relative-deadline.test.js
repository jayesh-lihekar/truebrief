import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../../src/engine/analyze.js";

function deadline(text) {
  return analyzeRequest(text).items.find((item) => item.fieldId === "deadline");
}

describe("relative deadlines", () => {
  it.each([
    ["We need a Home page. Deadline is end of next month.", "end of next month"],
    ["Launch by the end of this month please.", "end of this month"],
    ["Please deliver next week.", "next week"],
  ])("marks %j as Unclear with the exact quote", (text, quote) => {
    const item = deadline(text);
    expect(item.label).toBe("unclear");
    expect(item.value).toBeNull();
    expect(item.evidence.map((entry) => entry.quote)).toContain(quote);
  });

  it("keeps a concrete date Confirmed", () => {
    const item = deadline("Deadline 15 March 2027.");
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("2027-03-15");
  });
});
