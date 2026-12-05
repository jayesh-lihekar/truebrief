import { describe, it, expect } from "vitest";

import { normaliseSources } from "../../src/engine/normalise.js";
import { runAllDetectorsForSources } from "../../src/engine/detectors/index.js";
import { verifyCandidates } from "../../src/engine/verify.js";
import { EvidenceSchema } from "../../src/shared/schemas.js";

const ORIGINAL =
  "Hi, I need a modern website for my business. " +
  "It should have a home page, about page, and a contact form. " +
  "I\u2019ll share the logo and content. " +
  "Please do it quickly and within a reasonable budget. " +
  "My budget is $500. Deadline is 15 December 2026.";

const REPLY = "The budget is \u20B940,000 and delivery by 20/12/2026.";

function buildSources(includeReply) {
  const sources = [
    {
      sourceId: "src-original",
      sourceType: "original",
      sequence: 0,
      text: ORIGINAL,
      acceptedForAnalysis: true,
    },
  ];

  if (includeReply) {
    sources.push({
      sourceId: "src-reply-1",
      sourceType: "reply",
      sequence: 1,
      text: REPLY,
      acceptedForAnalysis: true,
    });
  }

  return normaliseSources(sources);
}

describe("Verifier with the real detector registry", () => {
  it("verifies every rule candidate from the original request", () => {
    const sources = buildSources(false);
    const candidates = runAllDetectorsForSources(sources);
    const result = verifyCandidates(candidates, sources);

    expect(candidates.length).toBeGreaterThan(0);
    expect(result.rejectedCount).toBe(0);
    expect(result.verified).toHaveLength(candidates.length);
  });

  it("returns evidence whose quote equals the source text at its positions", () => {
    const sources = buildSources(true);
    const candidates = runAllDetectorsForSources(sources);
    const result = verifyCandidates(candidates, sources);
    const byId = new Map(sources.map((source) => [source.sourceId, source]));

    for (const { evidence } of result.verified) {
      const source = byId.get(evidence.sourceId);

      expect(EvidenceSchema.safeParse(evidence).success).toBe(true);
      expect(source.text.slice(evidence.start, evidence.end)).toBe(evidence.quote);
    }
  });

  it("keeps evidence IDs unique across original and reply", () => {
    const sources = buildSources(true);
    const candidates = runAllDetectorsForSources(sources);
    const result = verifyCandidates(candidates, sources);
    const ids = result.verified.map((entry) => entry.evidence.evidenceId);

    expect(result.rejectedCount).toBe(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives the same result when run twice", () => {
    const sources = buildSources(true);
    const candidates = runAllDetectorsForSources(sources);

    const first = verifyCandidates(candidates, sources);
    const second = verifyCandidates(candidates, sources);

    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });
});