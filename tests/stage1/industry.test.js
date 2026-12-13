import { describe, it, expect, vi } from "vitest";
import { analyzeRequest } from "../../src/engine/analyze.js";
import { analyzeRequestWithAI } from "../../src/engine/analyze-ai.js";
import { getFieldLabel } from "../../src/engine/data/domains.js";
import { buildExportModel } from "../../src/shared/export/model.js";

const itemOf = (result, fieldId) => result.items.find((item) => item.fieldId === fieldId);
const mockClient = (response) => ({ generate: vi.fn(async () => JSON.stringify(response)) });
const WITH_KEY = { GEMINI_API_KEY: "test-key" };

const VIDEO =
  "I need my 20-minute wedding footage edited into a 5-minute highlight reel with music and colour grading. Deliver in 4K MP4 by 10 January 2027. Budget is 15000 rupees.";
const EVENT =
  "We are organising a product launch event for 200 guests in Mumbai on 5 March 2027. Need venue, catering and stage setup. Budget around 5 lakh.";
const DESIGN =
  "Need a logo and brand identity for my cafe, with warm colours and a playful style. Business card too. 3 logo concepts, 2 revision rounds. Budget INR 8000.";

describe("any-industry analysis", () => {
  it("finds the industry and its details for a video request", () => {
    const result = analyzeRequest(VIDEO);
    expect(result.domain).toBe("video");
    expect(itemOf(result, "projectType")).toMatchObject({ label: "confirmed", value: "Wedding video editing" });
    expect(itemOf(result, "features").value).toContain("Colour grading");
    expect(itemOf(result, "technologyAndHosting").value).toContain("4K resolution");
    expect(result.counts.confirmed).toBeGreaterThanOrEqual(6);
  });

  it("reads event details and keeps rupees for lakh", () => {
    const result = analyzeRequest(EVENT);
    expect(result.domain).toBe("event");
    expect(itemOf(result, "features").value).toContain("Catering");
    expect(itemOf(result, "budget").value).toBe("INR 500000");
  });

  it("reads design style and revision rounds", () => {
    const result = analyzeRequest(DESIGN);
    expect(result.domain).toBe("graphic_design");
    expect(itemOf(result, "designDirection").label).toBe("confirmed");
    expect(itemOf(result, "revisionPolicy").label).toBe("confirmed");
  });

  it("does not apply event words to a website request", () => {
    const result = analyzeRequest("Build a website for my bakery and host it on Netlify. Budget INR 20000.");
    expect(result.domain).toBe("website");
    expect(itemOf(result, "features")?.value ?? "").not.toMatch(/venue|host/i);
  });

  it("uses industry labels and questions", () => {
    const result = analyzeRequest(VIDEO);
    expect(getFieldLabel("features", "video")).not.toBe(getFieldLabel("features", "website"));
    const model = buildExportModel({ currentAnalysis: result, replies: [] }, { date: "2026-12-13" });
    expect(model.fields.find((f) => f.fieldId === "features").label).toBe(getFieldLabel("features", "video"));
    expect(result.questions.every((q) => !/web ?site|page/i.test(q.text))).toBe(true);
  });
});

describe("AI confirms only verified, safe, specific values", () => {
  const REQUEST = "We need a website for our bakery. Most visitors will be young families nearby.";

  it("a verified specific AI value fills a missing field as Confirmed", async () => {
    const result = await analyzeRequestWithAI(REQUEST, {
      useAI: true,
      env: WITH_KEY,
      client: mockClient({ candidates: [
        { fieldId: "targetAudience", quote: "young families nearby", suggestedStatus: "confirmed", value: "Young local families" },
      ] }),
    });
    expect(itemOf(result, "targetAudience")).toMatchObject({ label: "confirmed", value: "Young local families", source: "ai_verified" });
  });

  it("a made-up quote is rejected", async () => {
    const result = await analyzeRequestWithAI(REQUEST, {
      useAI: true,
      env: WITH_KEY,
      client: mockClient({ candidates: [
        { fieldId: "targetAudience", quote: "students in Pune", suggestedStatus: "confirmed" },
      ] }),
    });
    expect(itemOf(result, "targetAudience").label).toBe("missing");
  });

  it("AI never confirms a budget on its own", async () => {
    const text = "We need a website. We can spend fifty thousand.";
    const result = await analyzeRequestWithAI(text, {
      useAI: true,
      env: WITH_KEY,
      client: mockClient({ candidates: [
        { fieldId: "budget", quote: "fifty thousand", suggestedStatus: "confirmed", value: "INR 50000" },
      ] }),
    });
    expect(itemOf(result, "budget").label).not.toBe("confirmed");
  });
});
