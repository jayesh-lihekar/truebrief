import { describe, expect, it } from "vitest";

import {
  CandidateSchema,
  RequirementItemSchema,
  ReplyRecordSchema,
  SourceSegmentSchema,
} from "../../src/shared/schemas.js";

describe("TrueBrief shared data contract", () => {
  it("accepts a valid original source segment", () => {
    const result = SourceSegmentSchema.safeParse({
      sourceId: "source-original",
      sourceType: "original",
      sequence: 0,
      text: "Build a website with three pages.",
    });

    expect(result.success).toBe(true);
  });

  it("rejects an empty source segment", () => {
    const result = SourceSegmentSchema.safeParse({
      sourceId: "source-original",
      sourceType: "original",
      sequence: 0,
      text: "",
    });

    expect(result.success).toBe(false);
  });

  it("accepts an AI candidate without trusted positions", () => {
    const result = CandidateSchema.safeParse({
      candidateId: "candidate-1",
      fieldId: "features",
      proposedValue: "Contact form",
      kind: "concrete",
      sourceId: "source-original",
      quote: "contact form",
      start: null,
      end: null,
      detectorId: "ai-suggester",
      origin: "ai",
    });

    expect(result.success).toBe(true);
  });

  it("rejects a rules candidate without source positions", () => {
    const result = CandidateSchema.safeParse({
      candidateId: "candidate-2",
      fieldId: "features",
      proposedValue: "Contact form",
      kind: "concrete",
      sourceId: "source-original",
      quote: "contact form",
      start: null,
      end: null,
      detectorId: "feature-detector",
      origin: "rules",
    });

    expect(result.success).toBe(false);
  });

  it("accepts a Missing item without evidence", () => {
    const result = RequirementItemSchema.safeParse({
      fieldId: "deadline",
      label: "missing",
      value: null,
      evidence: [],
      notes: [],
    });

    expect(result.success).toBe(true);
  });

  it("rejects a Confirmed item without evidence", () => {
    const result = RequirementItemSchema.safeParse({
      fieldId: "budget",
      label: "confirmed",
      value: "$500",
      evidence: [],
      notes: [],
    });

    expect(result.success).toBe(false);
  });

  it("rejects an accepted reply without user confirmation", () => {
    const result = ReplyRecordSchema.safeParse({
      replyId: "reply-1",
      sourceId: "source-reply-1",
      text: "The deadline is Friday.",
      questionId: "q-deadline",
      matchedFieldId: "deadline",
      matchConfirmed: false,
      status: "accepted",
    });

    expect(result.success).toBe(false);
  });
});