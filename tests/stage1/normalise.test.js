import { describe, expect, it } from "vitest";

import {
  normaliseForMatching,
  findWhitespaceFlexibleTermPositions,
  normaliseText,
  normaliseSource,
  normaliseSources,
  findQuoteMatches,
  getSourceQuote,
} from "../../src/engine/normalise.js";

const originalSource = {
  sourceId: "source-original",
  sourceType: "original",
  sequence: 0,
  text: 'Build a “Modern” website. Budget is $500.',
};

describe("TrueBrief Normalisation Engine", () => {
  it("preserves the original client text", () => {
    const result = normaliseText(originalSource.text);

    expect(result.originalText).toBe(originalSource.text);
  });

  it("creates a matching representation", () => {
    const result = normaliseForMatching(
      'Build a “Modern” site.\u00A0Need it ASAP.'
    );

    expect(result).toBe(
      'build a "modern" site. need it asap.'
    );
  });

  it("preserves UTF-16 string length", () => {
    const input = 'Build “Modern” pages 😀 ASAP.';

    const output = normaliseForMatching(input);

    expect(output.length).toBe(input.length);
  });

  it("normalises a source while preserving its original content", () => {
    const result = normaliseSource(originalSource);

    expect(result.sourceId).toBe("source-original");
    expect(result.sourceType).toBe("original");
    expect(result.text).toBe(originalSource.text);
    expect(result.length).toBe(originalSource.text.length);
    expect(result.matchingText.length).toBe(result.length);
  });

  it("rejects whitespace-only input", () => {
    expect(() => normaliseText("   ")).toThrow(
      "Input text cannot be empty."
    );
  });

  it("rejects input above the maximum character limit", () => {
    expect(() => normaliseText("a".repeat(3001))).toThrow(
      "Input exceeds the 3000 character limit."
    );
  });

  it("requires exactly one accepted original source", () => {
    const result = normaliseSources([
      originalSource,
      {
        sourceId: "reply-1",
        sourceType: "reply",
        sequence: 1,
        text: "The final deadline is Friday.",
      },
    ]);

    expect(result).toHaveLength(2);
    expect(result[0].sourceType).toBe("original");
    expect(result[1].sourceType).toBe("reply");
  });

  it("rejects duplicate source IDs", () => {
    expect(() =>
      normaliseSources([
        originalSource,
        {
          ...originalSource,
          sequence: 1,
        },
      ])
    ).toThrow("Source IDs must be unique.");
  });

  it("rejects multiple accepted original sources", () => {
    expect(() =>
      normaliseSources([
        originalSource,
        {
          ...originalSource,
          sourceId: "another-original",
          sequence: 1,
        },
      ])
    ).toThrow(
      "Exactly one accepted original request is required."
    );
  });

  it("finds a quote despite case and curly quote differences", () => {
    const source = normaliseSource(originalSource);

    const matches = findQuoteMatches(source, '"modern"');

    expect(matches).toHaveLength(1);
    expect(matches[0].quote).toBe("“Modern”");
    expect(
      source.text.slice(matches[0].start, matches[0].end)
    ).toBe(matches[0].quote);
  });

  it("returns all occurrences of a repeated quote", () => {
    const source = normaliseSource({
      sourceId: "repeated-source",
      sourceType: "original",
      sequence: 0,
      text: "Build a website. Build a website.",
    });

    const matches = findQuoteMatches(source, "BUILD A WEBSITE");

    expect(matches).toHaveLength(2);

    for (const match of matches) {
      expect(
        source.text.slice(match.start, match.end)
      ).toBe(match.quote);
    }
  });

  it("preserves offsets after an emoji", () => {
    const source = normaliseSource({
      sourceId: "emoji-source",
      sourceType: "original",
      sequence: 0,
      text: "Create 😀 a modern website.",
    });

    const matches = findQuoteMatches(source, "MODERN");

    expect(matches).toHaveLength(1);
    expect(
      source.text.slice(matches[0].start, matches[0].end)
    ).toBe("modern");
  });

  it("returns exact original text using source offsets", () => {
    const source = normaliseSource(originalSource);
    const matches = findQuoteMatches(source, "website");

    expect(getSourceQuote(
      source,
      matches[0].start,
      matches[0].end
    )).toBe("website");
  });

  it("rejects invalid source positions", () => {
    const source = normaliseSource(originalSource);

    expect(() => getSourceQuote(source, -1, 5)).toThrow(
      "Invalid source character positions."
    );

    expect(() => getSourceQuote(source, 10, 5)).toThrow(
      "Invalid source character positions."
    );
  });

  it("rejects missing source information", () => {
    expect(() => normaliseSource({
      sourceId: "invalid",
      sourceType: "unknown",
      sequence: 0,
      text: "A project request.",
    })).toThrow("sourceType must be original or reply.");
  });
});

describe("C8 whitespace-flexible matching", () => {
  it("matches phrases across newlines and repeated spaces without changing offsets", () => {
    const text = "Need a contact\nform and a contact  form.";
    const matchingText = normaliseForMatching(text);

    const positions = findWhitespaceFlexibleTermPositions(
      matchingText,
      "contact form"
    );

    expect(positions).toHaveLength(2);

    expect(text.slice(positions[0].start, positions[0].end))
      .toBe("contact\nform");

    expect(text.slice(positions[1].start, positions[1].end))
      .toBe("contact  form");
  });
});
