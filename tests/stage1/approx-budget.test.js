import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../../src/engine/analyze.js";

const budget = (text) => analyzeRequest(text).items.find((i) => i.fieldId === "budget");

describe("approximate budgets stay Unclear", () => {
  it.each([
    ["Website, budget around 50k.", "around 50k"],
    ["Website, budget approx. $2000.", "approx. $2000"],
    ["Website, budget 30k or so.", "30k or so"],
    ["Budget roughly Rs 20,000 for a logo.", "roughly Rs 20,000"],
  ])("%s", (text, quote) => {
    const item = budget(text);
    expect(item.label).toBe("unclear");
    expect(item.evidence.map((e) => e.quote)).toContain(quote);
  });

  it("keeps an exact budget Confirmed", () => {
    expect(budget("Website about our cafe, budget INR 9000.")).toMatchObject({ label: "confirmed", value: "INR 9000" });
  });
});
