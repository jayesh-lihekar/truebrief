import { describe, it, expect } from "vitest";
import { analyzeRequest } from "../../src/engine/analyze.js";
import { buildExportModel } from "../../src/shared/export/model.js";

const itemOf = (r, f) => r.items.find((i) => i.fieldId === f);
const model = (r) => buildExportModel({ currentAnalysis: r, replies: [] }, { date: "2026-12-13" });

describe("step 5: relative deadlines", () => {
  it.each([
    ["Website for my bakery, needed in two weeks.", "in two weeks"],
    ["Edit my video within 10 days please.", "within 10 days"],
    ["Logo needed 3 weeks from now.", "3 weeks from now"],
  ])("%s is an unclear deadline", (text, quote) => {
    const deadline = itemOf(analyzeRequest(text), "deadline");
    expect(deadline.label).toBe("unclear");
    expect(deadline.evidence[0].quote).toBe(quote);
  });

  it("a support period is not a deadline", () => {
    expect(itemOf(analyzeRequest("Website with 3 months of support."), "deadline").label).toBe("missing");
  });
});

describe("step 5: industries, edge cases and speed", () => {
  const CASES = {
    mobile_app: "We want a mobile app for our gym with class booking and payments. Launch by 1 April 2027. Budget INR 3 lakh.",
    marketing: "Run an Instagram marketing campaign for our clothing brand for 3 months. Budget INR 40000.",
  };

  it.each(Object.entries(CASES))("%s request finds its industry and a budget", (domain, text) => {
    const result = analyzeRequest(text);
    expect(result.domain).toBe(domain);
    expect(itemOf(result, "budget").label).toBe("confirmed");
  });

  it("a request with nothing useful is all Missing and still exports", () => {
    const result = analyzeRequest("Hi, can you help me?");
    expect(result.counts.confirmed).toBe(0);
    const m = model(result);
    const total = Object.values(m.percentages).reduce((a, b) => a + b, 0);
    expect(total).toBe(100);
    expect(m.isComplete).toBe(false);
  });

  it("two different budgets in one request are not Confirmed", () => {
    const result = analyzeRequest("Website for my shop. Budget INR 20000. Actually budget INR 35000.");
    expect(["unclear", "conflicting"]).toContain(itemOf(result, "budget").label);
  });

  it("a request at the 3000-character limit is analysed in under a second", () => {
    const text = Array(40).fill(
      "We need a website for our restaurant with Home, Menu and Contact pages, online booking, budget INR 50000, deadline 30 June 2027."
    ).join(" ").slice(0, 3000);
    const start = performance.now();
    analyzeRequest(text);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
