import { describe, it, expect } from "vitest";
import { analyzeRequest } from "../../src/engine/analyze.js";

const deadline = (text) => analyzeRequest(text).items.find((i) => i.fieldId === "deadline");

describe("fix 4: dates are tied to their context", () => {
  it("a content hand-over date does not compete with the launch date", () => {
    const item = deadline(
      "I need a website for my bakery. I will send the logo, photos and all the text by 20 January 2027. Launch must be done by 15 February 2027."
    );
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("2027-02-15");
    expect(item.evidence.map((e) => e.quote)).toEqual(["15 February 2027"]);
  });

  it("two real deadline dates still conflict or stay unclear", () => {
    const item = deadline("Launch by 15 February 2027. Actually the launch must be 1 March 2027.");
    expect(["unclear", "conflicting"]).toContain(item.label);
  });

  it("a hand-over date alone is not the deadline", () => {
    expect(deadline("Website for my shop. I will send the photos by 20 January 2027.").label).toBe("missing");
  });
});
