import { describe, it, expect } from "vitest";

import {
  labelVerifiedCandidates,
} from "../../src/engine/label.js";

import {
  getAllFieldIds,
} from "../../src/engine/data/fields.js";

function makeVerified(fieldId, kind, value, id, sourceId = "source-original") {
  const quote = `Evidence for ${id}`;

  const candidate = {
    candidateId: id,
    fieldId,
    proposedValue: value,
    kind,
    sourceId,
    quote,
    start: 0,
    end: quote.length,
    detectorId: "test-detector",
    origin: "rules",
  };

  const evidence = {
    evidenceId: `ev-${id}`,
    candidateId: id,
    sourceId,
    quote,
    start: 0,
    end: quote.length,
    extractedValue: value,
    origin: "rules",
    verified: true,
  };

  return { candidate, evidence };
}

describe("labelVerifiedCandidates", () => {
  it("returns exactly 13 missing fields for empty input", () => {
    const result = labelVerifiedCandidates([]);

    expect(result).toHaveLength(13);
    expect(result.every((item) => item.label === "missing")).toBe(true);
    expect(result.map((item) => item.fieldId)).toEqual(getAllFieldIds());
  });

  it("classifies a concrete candidate as confirmed", () => {
    const result = labelVerifiedCandidates([
      makeVerified("deadline", "concrete", "2026-12-08", "test-1"),
    ]);

    const item = result.find((entry) => entry.fieldId === "deadline");

    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("2026-12-08");
    expect(item.evidence).toHaveLength(1);
  });

  it("classifies two distinct values from one source as conflicting", () => {
    const result = labelVerifiedCandidates([
      makeVerified("budget", "concrete", "INR 50000", "test-2"),
      makeVerified("budget", "concrete", "INR 75000", "test-3"),
    ]);

    const item = result.find((entry) => entry.fieldId === "budget");

    expect(item.label).toBe("conflicting");
    expect(item.value).toBeNull();
    expect(item.evidence).toHaveLength(2);
    expect(item.notes).toEqual([
      "Multiple different verified values were detected. Clarification is required.",
    ]);
  });

  it("classifies two distinct values from different sources as conflicting", () => {
    const result = labelVerifiedCandidates([
      makeVerified("budget", "concrete", "INR 50000", "test-2"),
      makeVerified("budget", "concrete", "INR 75000", "test-3", "source-reply-1"),
    ]);

    const item = result.find((entry) => entry.fieldId === "budget");

    expect(item.label).toBe("conflicting");
    expect(item.value).toBeNull();
    expect(item.evidence).toHaveLength(2);
  });

  it("lists every distinct value of a multi-value field as confirmed", () => {
    const result = labelVerifiedCandidates([
      makeVerified("pagesAndScope", "concrete", "Home page", "test-5"),
      makeVerified("pagesAndScope", "concrete", "About page", "test-6", "source-reply-1"),
    ]);

    const item = result.find((entry) => entry.fieldId === "pagesAndScope");

    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("Home page, About page");
    expect(item.evidence).toHaveLength(2);
  });

  it("classifies vague evidence as unclear", () => {
    const result = labelVerifiedCandidates([
      makeVerified("features", "vague", "some features", "test-4"),
    ]);

    const item = result.find((entry) => entry.fieldId === "features");

    expect(item.label).toBe("unclear");
    expect(item.value).toBeNull();
    expect(item.evidence).toHaveLength(1);
  });

  it("does not create a conflict for equivalent normalized values", () => {
    const result = labelVerifiedCandidates([
      makeVerified("budget", "concrete", "INR 50000", "test-5"),
      makeVerified("budget", "concrete", "inr   50000", "test-6"),
    ]);

    const item = result.find((entry) => entry.fieldId === "budget");

    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("INR 50000");
  });

  it("rejects unverified evidence", () => {
    const entry = makeVerified(
      "deadline",
      "concrete",
      "2026-12-08",
      "test-7"
    );

    entry.evidence.verified = false;

    expect(() => labelVerifiedCandidates([entry])).toThrow();
  });
});