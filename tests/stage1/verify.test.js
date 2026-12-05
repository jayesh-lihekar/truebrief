import { describe, it, expect } from "vitest";

import { verifyCandidates, REJECTION_REASONS } from "../../src/engine/verify.js";
import { EvidenceSchema } from "../../src/shared/schemas.js";

const SOURCE_ID = "src-original";
const TEXT = "Build a modern website quickly. Budget is $500.";

function makeSource(text, overrides = {}) {
  return {
    sourceId: SOURCE_ID,
    sourceType: "original",
    sequence: 0,
    text,
    acceptedForAnalysis: true,
    ...overrides,
  };
}

function ruleCandidate(text, quote, overrides = {}) {
  const start = text.indexOf(quote);

  if (start === -1) {
    throw new Error(`Test setup error: "${quote}" is not in the text.`);
  }

  return {
    candidateId: `cand-${overrides.sourceId ?? SOURCE_ID}-${start}-${quote.length}`,
    fieldId: "designDirection",
    proposedValue: quote.toLowerCase(),
    kind: "vague",
    sourceId: SOURCE_ID,
    quote,
    start,
    end: start + quote.length,
    detectorId: "vague-detector",
    origin: "rules",
    ...overrides,
  };
}

let aiCounter = 0;

function aiCandidate(quote, overrides = {}) {
  aiCounter += 1;

  return {
    candidateId: `cand-ai-${aiCounter}`,
    fieldId: "designDirection",
    proposedValue: quote,
    kind: "vague",
    sourceId: SOURCE_ID,
    quote,
    start: null,
    end: null,
    detectorId: "ai-suggester",
    origin: "ai",
    ...overrides,
  };
}

describe("TrueBrief evidence verifier", () => {
  it("verifies a rule candidate and builds schema-valid evidence", () => {
    const result = verifyCandidates(
      [ruleCandidate(TEXT, "modern")],
      [makeSource(TEXT)]
    );

    expect(result.rejectedCount).toBe(0);
    expect(result.verified).toHaveLength(1);

    const { evidence, candidate } = result.verified[0];

    expect(EvidenceSchema.safeParse(evidence).success).toBe(true);
    expect(evidence.quote).toBe("modern");
    expect(evidence.start).toBe(TEXT.indexOf("modern"));
    expect(evidence.end).toBe(TEXT.indexOf("modern") + "modern".length);
    expect(evidence.sourceId).toBe(SOURCE_ID);
    expect(evidence.candidateId).toBe(candidate.candidateId);
    expect(evidence.extractedValue).toBe("modern");
    expect(evidence.origin).toBe("rules");
    expect(evidence.verified).toBe(true);
  });

  it("uses the exact original text as the evidence quote", () => {
    const candidate = ruleCandidate(TEXT, "modern", { quote: "MODERN" });
    const result = verifyCandidates([candidate], [makeSource(TEXT)]);

    expect(result.verified).toHaveLength(1);
    expect(result.verified[0].evidence.quote).toBe("modern");
  });

  it("rejects a quote that does not match the stated positions", () => {
    const candidate = ruleCandidate(TEXT, "modern", { quote: "website" });
    const result = verifyCandidates([candidate], [makeSource(TEXT)]);

    expect(result.verified).toHaveLength(0);
    expect(result.rejected[0].reason).toBe("quote_mismatch");
  });

  it("rejects positions beyond the source length", () => {
    const candidate = ruleCandidate(TEXT, "modern", {
      quote: "abcdef",
      start: TEXT.length - 1,
      end: TEXT.length + 5,
    });
    const result = verifyCandidates([candidate], [makeSource(TEXT)]);

    expect(result.rejected[0].reason).toBe("position_out_of_range");
  });

  it("accepts a rule amount whose normalised digits are not in the quote", () => {
    const text = "Budget is \u20B950k.";
    const candidate = ruleCandidate(text, "\u20B950k", {
      fieldId: "budget",
      proposedValue: "INR 50000",
      kind: "concrete",
      detectorId: "money-detector",
    });
    const result = verifyCandidates([candidate], [makeSource(text)]);

    expect(result.rejectedCount).toBe(0);
    expect(result.verified[0].evidence.extractedValue).toBe("INR 50000");
  });

  it("finds an AI quote that has no positions and assigns them", () => {
    const result = verifyCandidates(
      [aiCandidate("modern")],
      [makeSource(TEXT)]
    );

    expect(result.verified).toHaveLength(1);

    const { evidence } = result.verified[0];

    expect(evidence.start).toBe(TEXT.indexOf("modern"));
    expect(evidence.origin).toBe("ai");
    expect(TEXT.slice(evidence.start, evidence.end)).toBe("modern");
  });

  it("matches an AI quote despite case and curly-quote differences", () => {
    const text = "I\u2019ll send the LOGO.";
    const result = verifyCandidates(
      [aiCandidate("I'll send the logo")],
      [makeSource(text)]
    );

    expect(result.verified).toHaveLength(1);
    expect(result.verified[0].evidence.quote).toBe("I\u2019ll send the LOGO");
  });

  it("rejects an AI quote that was reworded", () => {
    const result = verifyCandidates(
      [aiCandidate("quick turnaround")],
      [makeSource(TEXT)]
    );

    expect(result.verified).toHaveLength(0);
    expect(result.rejected[0].reason).toBe("quote_not_found");
  });

  it("rejects an AI quote that appears more than once", () => {
    const text = "Quickly now. Quickly again.";
    const result = verifyCandidates(
      [aiCandidate("quickly")],
      [makeSource(text)]
    );

    expect(result.rejected[0].reason).toBe("ambiguous_quote");
  });

  it("rejects an AI budget value that is not in its quote", () => {
    const candidate = aiCandidate("$500", {
      fieldId: "budget",
      proposedValue: "USD 800",
      kind: "concrete",
    });
    const result = verifyCandidates([candidate], [makeSource(TEXT)]);

    expect(result.rejected[0].reason).toBe("value_not_in_quote");
  });

  it("accepts an AI budget value copied from its quote", () => {
    const candidate = aiCandidate("$500", {
      fieldId: "budget",
      proposedValue: "USD 500",
      kind: "concrete",
    });
    const result = verifyCandidates([candidate], [makeSource(TEXT)]);

    expect(result.verified).toHaveLength(1);
  });

  it("rejects a candidate for an unknown source", () => {
    const candidate = ruleCandidate(TEXT, "modern", { sourceId: "other" });
    const result = verifyCandidates([candidate], [makeSource(TEXT)]);

    expect(result.rejected[0].reason).toBe("unknown_source");
  });

  it("rejects a candidate from a source excluded from analysis", () => {
    const result = verifyCandidates(
      [ruleCandidate(TEXT, "modern")],
      [makeSource(TEXT, { acceptedForAnalysis: false })]
    );

    expect(result.rejected[0].reason).toBe("source_not_accepted");
  });

  it("rejects invalid candidates without throwing", () => {
    const noPositions = ruleCandidate(TEXT, "modern", { start: null, end: null });
    const result = verifyCandidates(
      [null, {}, noPositions],
      [makeSource(TEXT)]
    );

    expect(result.verified).toHaveLength(0);
    expect(result.rejectedCount).toBe(3);
    expect(result.rejected.every((r) => r.reason === "invalid_candidate")).toBe(true);
  });

  it("rejects a repeated candidate ID", () => {
    const candidate = ruleCandidate(TEXT, "modern");
    const result = verifyCandidates(
      [candidate, { ...candidate }],
      [makeSource(TEXT)]
    );

    expect(result.verified).toHaveLength(1);
    expect(result.rejected[0].reason).toBe("duplicate_candidate_id");
  });

  it("keeps exact positions after an emoji", () => {
    const text = "\uD83D\uDE42 Budget is $500.";
    const result = verifyCandidates(
      [ruleCandidate(text, "$500", {
        fieldId: "budget",
        proposedValue: "USD 500",
        kind: "concrete",
        detectorId: "money-detector",
      })],
      [makeSource(text)]
    );

    const { evidence } = result.verified[0];

    expect(evidence.start).toBe(text.indexOf("$500"));
    expect(text.slice(evidence.start, evidence.end)).toBe("$500");
  });

  it("verifies candidates from a reply source", () => {
    const reply = "Deadline is 15 December 2026.";
    const replySource = makeSource(reply, {
      sourceId: "src-reply-1",
      sourceType: "reply",
      sequence: 1,
    });
    const candidate = ruleCandidate(reply, "15 December 2026", {
      sourceId: "src-reply-1",
      fieldId: "deadline",
      proposedValue: "2026-12-15",
      kind: "concrete",
      detectorId: "date-detector",
    });
    const result = verifyCandidates([candidate], [makeSource(TEXT), replySource]);

    expect(result.verified).toHaveLength(1);
    expect(result.verified[0].evidence.sourceId).toBe("src-reply-1");
  });

  it("produces unique evidence IDs and quotes equal to the source", () => {
    const candidates = [
      ruleCandidate(TEXT, "modern"),
      ruleCandidate(TEXT, "quickly", { fieldId: "deadline" }),
      ruleCandidate(TEXT, "$500", {
        fieldId: "budget",
        proposedValue: "USD 500",
        kind: "concrete",
        detectorId: "money-detector",
      }),
    ];
    const result = verifyCandidates(candidates, [makeSource(TEXT)]);
    const ids = result.verified.map((v) => v.evidence.evidenceId);

    expect(result.rejectedCount).toBe(0);
    expect(new Set(ids).size).toBe(ids.length);

    for (const { evidence } of result.verified) {
      expect(TEXT.slice(evidence.start, evidence.end)).toBe(evidence.quote);
    }
  });

  it("does not mutate its inputs", () => {
    const candidates = [ruleCandidate(TEXT, "modern"), aiCandidate("quickly")];
    const sources = [makeSource(TEXT)];
    const before = JSON.stringify({ candidates, sources });

    verifyCandidates(candidates, sources);

    expect(JSON.stringify({ candidates, sources })).toBe(before);
  });

  it("only uses documented rejection reasons", () => {
    const result = verifyCandidates(
      [null, aiCandidate("quick turnaround")],
      [makeSource(TEXT)]
    );

    for (const entry of result.rejected) {
      expect(REJECTION_REASONS).toContain(entry.reason);
    }
  });

  it("rejects invalid inputs", () => {
    expect(() => verifyCandidates("x", [makeSource(TEXT)])).toThrow();
    expect(() => verifyCandidates([], [])).toThrow();
    expect(() => verifyCandidates([], [{ sourceId: "a" }])).toThrow();
    expect(() =>
      verifyCandidates([], [makeSource(TEXT), makeSource(TEXT)])
    ).toThrow();
  });
});