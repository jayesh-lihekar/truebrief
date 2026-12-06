import { describe, expect, it } from "vitest";

import { normaliseSource } from "../../src/engine/normalise.js";
import { detectPageCandidates } from "../../src/engine/detectors/pages.js";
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

describe("TrueBrief Page and Scope Detector", () => {
  it("detects homepage", () => {
    const result = detectPageCandidates(
      makeSource("Build a homepage for the company.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("Home page");
    expect(result[0].quote).toBe("homepage");
  });

  it("detects home page with separate words", () => {
    const result = detectPageCandidates(
      makeSource("We need a home page.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("Home page");
  });

  it("detects About Us page", () => {
    const result = detectPageCandidates(
      makeSource("Add an About Us page.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("About page");
    expect(result[0].quote).toBe("About Us page");
  });

  it("detects landing page", () => {
    const result = detectPageCandidates(
      makeSource("Create a landing page.")
    );

    expect(result[0].proposedValue).toBe("Landing page");
  });

  it("detects multiple named pages", () => {
    const result = detectPageCandidates(
      makeSource("Include Home page, About page, and Contact page.")
    );

    expect(result.map((item) => item.proposedValue)).toEqual([
      "Home page",
      "About page",
      "Contact page",
    ]);
  });

  it("does not confuse contact form with contact page", () => {
    const result = detectPageCandidates(
      makeSource("Add a contact form to the website.")
    );

    expect(result).toEqual([]);
  });

  it("does not detect ordinary use of the word home", () => {
    const result = detectPageCandidates(
      makeSource("Customers can work from home.")
    );

    expect(result).toEqual([]);
  });

  it("detects numeric page count", () => {
    const result = detectPageCandidates(
      makeSource("The website should have 5 pages.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("5 pages");
    expect(result[0].kind).toBe("concrete");
  });

  it("detects hyphenated page count", () => {
    const result = detectPageCandidates(
      makeSource("Build a 5-page website.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("5 pages");
    expect(result[0].quote).toBe("5-page");
  });

  it("detects number words", () => {
    const result = detectPageCandidates(
      makeSource("We need five pages for the website.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("5 pages");
  });

  it("marks approximate page counts as hedge candidates", () => {
    const result = detectPageCandidates(
      makeSource("We need approximately 5 pages.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("approximately 5 pages");
    expect(result[0].kind).toBe("hedge");
  });

  it("detects up to page count", () => {
    const result = detectPageCandidates(
      makeSource("The website can have up to 5 pages.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("up to 5 pages");
  });

  it("detects minimum page count", () => {
    const result = detectPageCandidates(
      makeSource("We need a minimum of 5 pages.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("minimum of 5 pages");
  });

  it("does not detect unrelated quantities", () => {
    const result = detectPageCandidates(
      makeSource("The website will have 5 users and 10 products.")
    );

    expect(result).toEqual([]);
  });

  it("detects repeated page names", () => {
    const result = detectPageCandidates(
      makeSource("Create a contact page and another contact page.")
    );

    expect(result).toHaveLength(2);
    expect(result[0].start).not.toBe(result[1].start);
  });

  it("preserves original source offsets after emoji", () => {
    const source = makeSource(
      "🚀 Build a homepage and 5 pages."
    );

    const result = detectPageCandidates(source);

    expect(result).toHaveLength(2);

    for (const candidate of result) {
      expect(
        source.text.slice(candidate.start, candidate.end)
      ).toBe(candidate.quote);
    }
  });

  it("does not analyze excluded replies", () => {
    const source = makeSource(
      "Add a contact page and 5 pages.",
      {
        sourceType: "reply",
        sequence: 1,
        acceptedForAnalysis: false,
      }
    );

    expect(detectPageCandidates(source)).toEqual([]);
  });

  it("returns candidates that pass the shared schema", () => {
    const source = makeSource(
      "Build a homepage with 5 pages."
    );

    const result = detectPageCandidates(source);

    expect(result.length).toBeGreaterThan(0);

    for (const candidate of result) {
      expect(CandidateSchema.safeParse(candidate).success).toBe(true);
    }
  });

  it("generates stable candidate IDs", () => {
    const source = makeSource(
      "Build a homepage with 5 pages."
    );

    const first = detectPageCandidates(source);
    const second = detectPageCandidates(source);

    expect(first.map((item) => item.candidateId)).toEqual(
      second.map((item) => item.candidateId)
    );
  });

  it("generates different IDs for different sources", () => {
    const first = detectPageCandidates(
      makeSource("Build a homepage.", {
        sourceId: "original-request",
      })
    );

    const second = detectPageCandidates(
      makeSource("Build a homepage.", {
        sourceId: "client-reply",
      })
    );

    expect(first[0].candidateId).not.toBe(second[0].candidateId);
  });

  it("rejects invalid source input", () => {
    expect(() => detectPageCandidates(null)).toThrow(
      "A valid source object is required."
    );
  });

  it("rejects an empty source ID", () => {
    expect(() =>
      detectPageCandidates({
        sourceId: "",
        text: "Build a homepage.",
      })
    ).toThrow("Source must contain a valid sourceId.");
  });

  it("rejects mismatched matching text length", () => {
    expect(() =>
      detectPageCandidates({
        sourceId: "source-original",
        text: "Build a homepage.",
        matchingText: "short",
      })
    ).toThrow("Matching text must preserve source length.");
  });

  it("does not match homepage inside a larger word", () => {
    const result = detectPageCandidates(
      makeSource("The homepagebuilder package is installed.")
    );

    expect(result).toEqual([]);
  });

  it("normalizes one page to singular form", () => {
    const result = detectPageCandidates(
      makeSource("The website needs one page.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("1 page");
  });
});

describe("Page range regression — C1", () => {
  it("preserves a numeric to-range instead of choosing its upper bound", () => {
    const result = detectPageCandidates(
      makeSource("The website should have 5 to 7 pages.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("5–7 pages");
    expect(result[0].kind).toBe("concrete");
    expect(result[0].quote).toBe("5 to 7 pages");
  });

  it("preserves a hyphenated numeric page range", () => {
    const result = detectPageCandidates(
      makeSource("Build a 5-7 pages website.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("5–7 pages");
    expect(result[0].quote).toBe("5-7 pages");
  });

  it("does not turn five or six pages into six pages", () => {
    const result = detectPageCandidates(
      makeSource("We need five or six pages.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("5 or 6 pages");
    expect(result[0].kind).toBe("hedge");
    expect(result[0].quote).toBe("five or six pages");
  });

  it("keeps the full range quote and exact source positions", () => {
    const source = makeSource(
      "🚀 Build a website with 5 to 7 pages."
    );

    const result = detectPageCandidates(source);

    expect(result).toHaveLength(1);
    expect(
      source.text.slice(result[0].start, result[0].end)
    ).toBe("5 to 7 pages");
    expect(result[0].quote).toBe("5 to 7 pages");
  });

  it("continues to detect a hyphenated single page count", () => {
    const result = detectPageCandidates(
      makeSource("Build a 5-page website.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("5 pages");
    expect(result[0].quote).toBe("5-page");
  });
});

describe("C8 whitespace-flexible page matching", () => {
  it("detects About Us page across newline and repeated spaces", () => {
    const examples = [
      { text: "Add an About\nUs page.", quote: "About\nUs page" },
      { text: "Add an About  Us page.", quote: "About  Us page" },
    ];

    for (const example of examples) {
      const result = detectPageCandidates(makeSource(example.text));

      const candidate = result.find(
        (item) => item.proposedValue === "About page"
      );

      expect(candidate).toBeDefined();
      expect(candidate.quote).toBe(example.quote);
      expect(example.text.slice(candidate.start, candidate.end))
        .toBe(candidate.quote);
    }
  });
});
