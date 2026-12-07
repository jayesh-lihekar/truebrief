import { describe, it, expect } from "vitest";

import { analyzeRequest } from "../../src/engine/analyze.js";
import { generateProjectBrief } from "../../src/engine/generate/brief.js";
import { generateChecklist } from "../../src/engine/generate/checklist.js";
import { generateQuestions } from "../../src/engine/generate/questions.js";

describe("Generator modules", () => {
  const result = analyzeRequest(
    "The client will provide the logo by 2026-12-08."
  );

  it("generates a project brief", () => {
    const brief = generateProjectBrief(result.items);

    expect(brief).toContain("PROJECT BRIEF");
    expect(brief).toContain("Confirmed project requirements:");
    expect(brief).toContain("Requirements needing clarification:");
  });

  it("generates checklist entries for all 13 fields", () => {
    const checklist = generateChecklist(result.items);

    expect(checklist).toHaveLength(13);

    expect(
      checklist.every((item) => item.checked === false)
    ).toBe(true);

    expect(
      checklist.some((item) => item.group === "deliverable")
    ).toBe(true);

    expect(
      checklist.some((item) => item.group === "resolve_before_start")
    ).toBe(true);
  });

  it("generates no more than 10 questions", () => {
    const questions = generateQuestions(result.items);

    expect(questions.length).toBeLessThanOrEqual(10);

    for (const question of questions) {
      expect(question.questionId).toBeTruthy();
      expect(question.text).toBeTruthy();
      expect(question.score).toBeGreaterThanOrEqual(0);
    }
  });

  it("does not generate questions for confirmed-only items", () => {
    const confirmedOnly = result.items.map((item) => ({
      ...item,
      label: "confirmed",
      value: item.value || "Test value",
    }));

    expect(generateQuestions(confirmedOnly)).toHaveLength(0);
  });

  it("rejects a non-array input", () => {
    expect(() => generateChecklist(null)).toThrow();
    expect(() => generateQuestions(null)).toThrow();
    expect(() => generateProjectBrief(null)).toThrow();
  });

  it("preserves the 13-field analysis contract", () => {
    const fresh = analyzeRequest(
      "The project budget is INR 50000."
    );

    expect(fresh.items).toHaveLength(13);
    expect(fresh.checklist).toHaveLength(13);
    expect(fresh.counts.total).toBe(13);
  });
});