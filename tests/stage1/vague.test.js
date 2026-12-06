import { describe, expect, it } from "vitest";

import {
  normaliseSource,
} from "../../src/engine/normalise.js";

import {
  detectVagueCandidates,
} from "../../src/engine/detectors/vague.js";

import {
  CandidateSchema,
} from "../../src/shared/schemas.js";

import {
  VAGUE_TERMS,
  VAGUE_WORDS,
} from "../../src/engine/data/vagueWords.js";

import {
  FEATURE_LEXICON,
  getFeatureByAlias,
} from "../../src/engine/data/featureLexicon.js";

function makeSource(text, options = {}) {
  return normaliseSource({
    sourceId: options.sourceId ?? "source-original",
    sourceType: options.sourceType ?? "original",
    sequence: options.sequence ?? 0,
    text,
    acceptedForAnalysis: options.acceptedForAnalysis ?? true,
  });
}

describe("TrueBrief Vague Language Registry", () => {
  it("contains the core vague terms from the project concept", () => {
    expect(VAGUE_WORDS).toHaveProperty("modern");
    expect(VAGUE_WORDS).toHaveProperty("simple");
    expect(VAGUE_WORDS).toHaveProperty("asap");
  });

  it("maps modern to design direction", () => {
    expect(VAGUE_WORDS.modern).toContain("designDirection");
  });

  it("maps quickly to deadline", () => {
    expect(VAGUE_WORDS.quickly).toContain("deadline");
  });

  it("contains only terms with valid field mappings", () => {
    const validFields = new Set([
      "projectType",
      "pagesAndScope",
      "features",
      "contentAndAssets",
      "designDirection",
      "deadline",
      "budget",
      "technologyAndHosting",
      "responsibilities",
      "definitionOfDone",
      "revisionPolicy",
      "targetAudience",
      "supportAndMaintenance",
    ]);

    for (const entry of VAGUE_TERMS) {
      expect(entry.term.length).toBeGreaterThan(0);
      expect(entry.fields.length).toBeGreaterThan(0);

      for (const field of entry.fields) {
        expect(validFields.has(field)).toBe(true);
      }
    }
  });
});

describe("TrueBrief Vague Detector", () => {
  it("detects modern in a client request", () => {
    const source = makeSource("Build a modern website.");

    const candidates = detectVagueCandidates(source);

    expect(candidates).toHaveLength(1);
    expect(candidates[0].fieldId).toBe("designDirection");
    expect(candidates[0].quote).toBe("modern");
    expect(candidates[0].kind).toBe("vague");
  });

  it("detects ASAP without case sensitivity", () => {
    const source = makeSource("I need this ASAP.");

    const candidates = detectVagueCandidates(source);

    expect(candidates).toHaveLength(1);
    expect(candidates[0].fieldId).toBe("deadline");
    expect(candidates[0].quote).toBe("ASAP");
  });

  it("maps simple to both design and features", () => {
    const source = makeSource("Keep the design simple.");

    const candidates = detectVagueCandidates(source);

    expect(candidates.map((item) => item.fieldId)).toEqual([
      "designDirection",
      "features",
    ]);
  });

  it("detects budget-related vague terms", () => {
    const source = makeSource("Keep the price affordable.");

    const candidates = detectVagueCandidates(source);

    expect(candidates).toHaveLength(1);
    expect(candidates[0].fieldId).toBe("budget");
  });

  it("does not detect terms inside larger words", () => {
    const source = makeSource("Somehow we will build a website.");

    const candidates = detectVagueCandidates(source);

    expect(candidates).toHaveLength(0);
  });

  it("detects all repeated occurrences", () => {
    const source = makeSource(
      "Build a modern website with a modern dashboard."
    );

    const candidates = detectVagueCandidates(source);

    expect(candidates).toHaveLength(2);
    expect(candidates[0].start).not.toBe(candidates[1].start);
  });

  it("prefers a longer vague phrase over overlapping shorter terms", () => {
    const source = makeSource(
      "Complete the project as soon as possible."
    );

    const candidates = detectVagueCandidates(source);

    expect(candidates).toHaveLength(1);
    expect(candidates[0].quote).toBe("as soon as possible");
  });

  it("preserves exact original source offsets", () => {
    const source = makeSource(
      'Build a “Modern” website.'
    );

    const candidates = detectVagueCandidates(source);

    expect(candidates).toHaveLength(1);
    expect(
      source.text.slice(
        candidates[0].start,
        candidates[0].end
      )
    ).toBe(candidates[0].quote);

    expect(candidates[0].quote).toBe("Modern");
  });

  it("does not detect information from an excluded reply", () => {
    const source = makeSource(
      "The design should be modern.",
      {
        sourceType: "reply",
        sequence: 1,
        acceptedForAnalysis: false,
      }
    );

    expect(detectVagueCandidates(source)).toEqual([]);
  });

  it("returns valid Candidate schema objects", () => {
    const source = makeSource("Build a modern website quickly.");

    const candidates = detectVagueCandidates(source);

    for (const candidate of candidates) {
      expect(CandidateSchema.safeParse(candidate).success).toBe(true);
    }
  });

  it("does not invent confirmed values", () => {
    const source = makeSource("Build a simple website.");

    const candidates = detectVagueCandidates(source);

    expect(candidates.every((item) => item.kind === "vague")).toBe(true);
    expect(candidates.some((item) => item.origin === "ai")).toBe(false);
  });

  it("rejects invalid source input", () => {
    expect(() => detectVagueCandidates(null)).toThrow(
      "A valid source object is required."
    );
  });
});

describe("TrueBrief Feature Lexicon", () => {
  it("contains canonical features", () => {
    expect(FEATURE_LEXICON.length).toBeGreaterThan(0);
  });

  it("maps contact us form to Contact form", () => {
    expect(getFeatureByAlias("contact us form").canonical).toBe(
      "Contact form"
    );
  });

  it("maps online payment to Payment integration", () => {
    expect(getFeatureByAlias("online payment").canonical).toBe(
      "Payment integration"
    );
  });

  it("returns null for an unknown alias", () => {
    expect(getFeatureByAlias("unknown feature")).toBeNull();
  });
});

describe("Vague candidate identity across sources", () => {
  it("uses source-specific candidate IDs", () => {
    const first = detectVagueCandidates(
      makeSource("Build a modern website.", {
        sourceId: "original-request",
      })
    );

    const second = detectVagueCandidates(
      makeSource("Build a modern website.", {
        sourceId: "client-reply",
      })
    );

    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(first[0].candidateId).not.toBe(second[0].candidateId);
  });
});

describe("C8 whitespace-flexible vague phrase matching", () => {
  it("detects as soon as possible across newline and repeated spaces", () => {
    const examples = [
      "Finish the project as soon\nas possible.",
      "Finish the project as soon  as possible.",
    ];

    for (const text of examples) {
      const source = makeSource(text);
      const candidates = detectVagueCandidates(source);

      const candidate = candidates.find(
        (item) =>
          item.fieldId === "deadline" &&
          item.quote.toLowerCase().startsWith("as soon")
      );

      expect(candidate).toBeDefined();
      expect(candidate.quote).toBe(
        text.slice(candidate.start, candidate.end)
      );
    }
  });
});
