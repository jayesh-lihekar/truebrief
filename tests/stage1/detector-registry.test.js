import { describe, expect, it } from "vitest";

import { normaliseSource } from "../../src/engine/normalise.js";

import {
  DETECTOR_IDS,
  runAllDetectors,
  runAllDetectorsForSources,
} from "../../src/engine/detectors/index.js";

import { CandidateSchema } from "../../src/shared/schemas.js";

function makeSource(text, options = {}) {
  return normaliseSource({
    sourceId: options.sourceId ?? "source-original",
    sourceType: options.sourceType ?? "original",
    sequence: options.sequence ?? 0,
    text,
    acceptedForAnalysis: options.acceptedForAnalysis ?? true,
  });
}

describe("TrueBrief Central Detector Registry", () => {
  it("registers all eight detector families", () => {
    expect(DETECTOR_IDS).toEqual([
      "vague-detector",
      "feature-detector",
      "date-detector",
      "money-detector",
      "page-scope-detector",
      "responsibility-detector",
      "responsibility-field-mapping-detector",
      "project-details-detector",
    ]);
  });

  it("runs every detector against one request", () => {
    const source = makeSource(
      "Build a modern website with a contact form and a 5-page scope. " +
      "Delivery deadline is 8 December 2026. " +
      "Project budget is Ã¢â€šÂ¹50,000. " +
      "The client will provide content and images; our agency manages hosting."
    );

    const candidates = runAllDetectors(source);

    const detectorIds = new Set(
      candidates.map((candidate) => candidate.detectorId)
    );

    for (const detectorId of DETECTOR_IDS) {
      expect(detectorIds.has(detectorId)).toBe(true);
    }
  });

  it("returns candidates that pass the shared schema", () => {
    const source = makeSource(
      "Build a modern website with a contact form, 5 pages, " +
      "a deadline of 8 December 2026 and a budget of Ã¢â€šÂ¹50,000."
    );

    const candidates = runAllDetectors(source);

    expect(candidates.length).toBeGreaterThan(0);

    for (const candidate of candidates) {
      expect(CandidateSchema.safeParse(candidate).success).toBe(true);
    }
  });

  it("preserves exact quotes and source positions", () => {
    const source = makeSource(
      "Build a modern website with a contact form and budget Ã¢â€šÂ¹50,000."
    );

    const candidates = runAllDetectors(source);

    for (const candidate of candidates) {
      expect(candidate.sourceId).toBe(source.sourceId);

      expect(
        source.text.slice(candidate.start, candidate.end)
      ).toBe(candidate.quote);
    }
  });

  it("returns candidates in stable source-position order", () => {
    const source = makeSource(
      "Build a modern website with a contact form and a budget of Ã¢â€šÂ¹50,000."
    );

    const candidates = runAllDetectors(source);

    for (let index = 1; index < candidates.length; index += 1) {
      expect(candidates[index].start).toBeGreaterThanOrEqual(
        candidates[index - 1].start
      );
    }
  });

  it("does not mutate the source object", () => {
    const source = makeSource(
      "Build a modern website with a contact form."
    );

    const before = JSON.stringify(source);

    runAllDetectors(source);

    expect(JSON.stringify(source)).toBe(before);
  });

  it("ignores a source excluded from analysis", () => {
    const source = makeSource(
      "Build a modern website with a login feature.",
      {
        sourceType: "reply",
        sequence: 1,
        acceptedForAnalysis: false,
      }
    );

    expect(runAllDetectors(source)).toEqual([]);
  });

  it("runs detectors over multiple source segments", () => {
    const sources = [
      makeSource("Build a modern homepage.", {
        sourceId: "original-request",
      }),
      makeSource("Please add a login feature.", {
        sourceId: "client-reply",
        sourceType: "reply",
        sequence: 1,
      }),
    ];

    const candidates = runAllDetectorsForSources(sources);

    expect(
      new Set(candidates.map((candidate) => candidate.sourceId))
    ).toEqual(new Set(["original-request", "client-reply"]));
  });

  it("keeps candidate IDs unique across original request and replies", () => {
    const sources = [
      makeSource("Build a modern website with a login feature.", {
        sourceId: "original-request",
      }),
      makeSource("Build a modern website with a login feature.", {
        sourceId: "client-reply",
        sourceType: "reply",
        sequence: 1,
      }),
    ];

    const candidates = runAllDetectorsForSources(sources);

    const ids = candidates.map((candidate) => candidate.candidateId);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("ignores excluded reply segments in a collection", () => {
    const sources = [
      makeSource("Build a modern homepage.", {
        sourceId: "original-request",
      }),
      makeSource("Add a payment gateway.", {
        sourceId: "excluded-reply",
        sourceType: "reply",
        sequence: 1,
        acceptedForAnalysis: false,
      }),
    ];

    const candidates = runAllDetectorsForSources(sources);

    expect(
      candidates.some((candidate) => candidate.sourceId === "excluded-reply")
    ).toBe(false);
  });

  it("rejects duplicate source IDs", () => {
    const sources = [
      makeSource("Build a homepage.", {
        sourceId: "duplicate",
      }),
      makeSource("Add a login.", {
        sourceId: "duplicate",
        sourceType: "reply",
        sequence: 1,
      }),
    ];

    expect(() => runAllDetectorsForSources(sources)).toThrow(
      "Source IDs must be unique."
    );
  });

  it("rejects an empty source collection", () => {
    expect(() => runAllDetectorsForSources([])).toThrow(
      "At least one source segment is required."
    );
  });

  it("rejects invalid source input", () => {
    expect(() => runAllDetectors(null)).toThrow(
      "A valid source object is required."
    );
  });

  it("rejects mismatched matching-text length", () => {
    expect(() =>
      runAllDetectors({
        sourceId: "source-original",
        text: "Build a modern homepage.",
        matchingText: "short",
      })
    ).toThrow("Matching text must preserve source length.");
  });
});

describe("C8 whitespace-flexible feature matching", () => {
  it("detects contact form across newline and repeated spaces", () => {
    const examples = [
      { text: "Need a contact\nform.", quote: "contact\nform" },
      { text: "Need a contact  form.", quote: "contact  form" },
    ];

    for (const [index, example] of examples.entries()) {
      const source = makeSource(example.text, {
        sourceId: `c8-feature-${index}`,
      });

      const candidates = runAllDetectors(source);

      const candidate = candidates.find(
        (item) =>
          item.detectorId === "feature-detector" &&
          item.fieldId === "features" &&
          item.proposedValue === "Contact form"
      );

      expect(candidate).toBeDefined();
      expect(candidate.quote).toBe(example.quote);
      expect(example.text.slice(candidate.start, candidate.end))
        .toBe(candidate.quote);
    }
  });
});
