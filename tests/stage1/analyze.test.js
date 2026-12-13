import { describe, it, expect } from "vitest";

import {
  analyzeRequest,
  analyzeSources,
} from "../../src/engine/analyze.js";

import {
  AnalysisResultSchema,
} from "../../src/shared/schemas.js";

describe("analyzeRequest", () => {
  it("returns a valid 13-field analysis result", () => {
    const result = analyzeRequest(
      "The client will provide the logo by 2026-12-08. The project budget is INR 50000."
    );

    expect(
      AnalysisResultSchema.safeParse(result).success
    ).toBe(true);

    expect(result.items).toHaveLength(13);
    expect(result.counts.total).toBe(13);

    expect(
      result.counts.confirmed +
      result.counts.unclear +
      result.counts.missing +
      result.counts.conflicting
    ).toBe(13);
  });

  it("creates verified evidence for detected requirements", () => {
    const result = analyzeRequest(
      "The client will provide the logo. Launch by 2026-12-08."
    );

    const content = result.items.find(
      (item) => item.fieldId === "contentAndAssets"
    );

    const deadline = result.items.find(
      (item) => item.fieldId === "deadline"
    );

    expect(content.evidence.length).toBeGreaterThan(0);
    expect(deadline.evidence.length).toBeGreaterThan(0);

    for (const item of [content, deadline]) {
      expect(item.evidence.every(
        (evidence) => evidence.verified === true
      )).toBe(true);
    }
  });

  it("returns at most 10 clarification questions", () => {
    const result = analyzeRequest(
      "We may need some features for the project."
    );

    expect(result.questions.length).toBeLessThanOrEqual(10);

    for (const question of result.questions) {
      expect(
        ["unclear", "missing", "conflicting"]
      ).toContain(question.unresolvedStatus);
    }
  });

  it("uses rules_only mode without an AI provider", () => {
    const result = analyzeRequest(
      "The client will provide the logo.",
      { useAI: true }
    );

    expect(result.processingMode).toBe("rules_only");
    expect(result.usedAI).toBe(false);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("rejects an empty request", () => {
    expect(() => analyzeRequest("")).toThrow();
  });

  it("supports source collections", () => {
    const result = analyzeSources([
      {
        sourceId: "source-original",
        sourceType: "original",
        sequence: 0,
        text: "The project budget is INR 50000.",
        acceptedForAnalysis: true,
      },
    ]);

    expect(result.sourceSegments).toHaveLength(1);
    expect(result.processingMode).toBe("rules_only");
  });
});