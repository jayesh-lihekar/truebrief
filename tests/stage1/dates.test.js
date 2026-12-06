import { describe, expect, it } from "vitest";
import { normaliseSource } from "../../src/engine/normalise.js";
import { detectDateCandidates } from "../../src/engine/detectors/dates.js";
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

describe("TrueBrief Date Detector", () => {
  it("detects ISO dates", () => {
    const result = detectDateCandidates(
      makeSource("The delivery deadline is 2026-12-08.")
    );
    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("2026-12-08");
    expect(result[0].quote).toBe("2026-12-08");
  });

  it("detects unambiguous day-first slash dates", () => {
    const result = detectDateCandidates(
      makeSource("The project deadline is 18/12/2026.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("2026-12-18");
    expect(result[0].kind).toBe("concrete");
  });

  it("detects unambiguous day-first hyphen dates", () => {
    const result = detectDateCandidates(
      makeSource("The launch deadline is 18-12-2026.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("2026-12-18");
    expect(result[0].kind).toBe("concrete");
  });

  it("marks ambiguous slash dates as vague", () => {
    const source = makeSource(
      "The delivery deadline is 04/03/2026."
    );

    const result = detectDateCandidates(source);

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("04/03/2026");
    expect(result[0].kind).toBe("vague");
    expect(result[0].quote).toBe("04/03/2026");
    expect(source.text.slice(result[0].start, result[0].end))
      .toBe(result[0].quote);
    expect(CandidateSchema.safeParse(result[0]).success).toBe(true);
  });

  it("marks ambiguous hyphen dates as vague", () => {
    const result = detectDateCandidates(
      makeSource("The delivery deadline is 04-03-2026.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("04-03-2026");
    expect(result[0].kind).toBe("vague");
  });

  it("detects unambiguous month-first numeric dates", () => {
    const result = detectDateCandidates(
      makeSource("The delivery deadline is 04/13/2026.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("2026-04-13");
    expect(result[0].kind).toBe("concrete");
  });

  it("detects numeric dates when both components are identical", () => {
    const result = detectDateCandidates(
      makeSource("The delivery deadline is 04/04/2026.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("2026-04-04");
    expect(result[0].kind).toBe("concrete");
  });
  it("detects day-first month-name dates", () => {
    const result = detectDateCandidates(
      makeSource("Delivery deadline: 8 December 2026.")
    );
    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("2026-12-08");
    expect(result[0].quote).toBe("8 December 2026");
  });

  it("detects abbreviated month names", () => {
    const result = detectDateCandidates(
      makeSource("The due date is 8 Dec 2026.")
    );
    expect(result[0].proposedValue).toBe("2026-12-08");
  });

  it("detects month-first dates", () => {
    const result = detectDateCandidates(
      makeSource("The deadline is December 8, 2026.")
    );
    expect(result[0].proposedValue).toBe("2026-12-08");
  });

  it("detects ordinal month-first dates", () => {
    const result = detectDateCandidates(
      makeSource("The launch deadline is December 8th, 2026.")
    );
    expect(result[0].proposedValue).toBe("2026-12-08");
  });

  it("detects multiple dates in separate deadline sentences", () => {
    const result = detectDateCandidates(
      makeSource("First delivery deadline: 2026-12-08. Final launch deadline: 15/12/2026.")
    );
    expect(result).toHaveLength(2);
    expect(result.map((item) => item.proposedValue)).toEqual([
      "2026-12-08",
      "2026-12-15",
    ]);
  });

  it("detects context after the date", () => {
    const result = detectDateCandidates(
      makeSource("The expected date is 8 Dec 2026, which is the final deadline.")
    );
    expect(result[0].proposedValue).toBe("2026-12-08");
  });

  it("detects a date after a delivery cue", () => {
    const result = detectDateCandidates(
      makeSource("We need the website delivered on 2026-12-08.")
    );
    expect(result).toHaveLength(1);
  });

  it("ignores unrelated historical dates", () => {
    const result = detectDateCandidates(
      makeSource("The company was founded on 8 December 2020.")
    );
    expect(result).toEqual([]);
  });

  it("rejects invalid calendar dates", () => {
    const result = detectDateCandidates(
      makeSource("The deadline is 31/02/2026.")
    );
    expect(result).toEqual([]);
  });

  it("detects yearless day-first dates without inventing a year", () => {
    const source = makeSource("Please deliver by 20 December.");
    const result = detectDateCandidates(source);

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("20 December");
    expect(result[0].kind).toBe("concrete");
    expect(result[0].quote).toBe("20 December");
    expect(source.text.slice(result[0].start, result[0].end))
      .toBe(result[0].quote);
  });

  it("detects yearless month-first dates", () => {
    const result = detectDateCandidates(
      makeSource("Deadline: December 20.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("December 20");
    expect(result[0].kind).toBe("concrete");
    expect(result[0].quote).toBe("December 20");
  });

  it("detects abbreviated yearless month names", () => {
    const result = detectDateCandidates(
      makeSource("Complete before 15 Jan.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("15 Jan");
    expect(result[0].kind).toBe("concrete");
  });

  it("does not partially extract yearless dates from full-year dates", () => {
    const result = detectDateCandidates(
      makeSource("Delivery deadline: 8 December 2026.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("2026-12-08");
  });
  it("does not resolve relative dates without a reference date", () => {
    const result = detectDateCandidates(
      makeSource("The deadline is next Friday.")
    );
    expect(result).toEqual([]);
  });

  it("preserves exact source positions after emoji", () => {
    const source = makeSource(
      "🚀 The delivery deadline is 8 Dec 2026."
    );
    const result = detectDateCandidates(source);
    expect(result).toHaveLength(1);
    expect(source.text.slice(result[0].start, result[0].end))
      .toBe(result[0].quote);
    expect(result[0].quote).toBe("8 Dec 2026");
  });

  it("ignores excluded replies", () => {
    const source = makeSource("The deadline is 2026-12-08.", {
      sourceType: "reply",
      sequence: 1,
      acceptedForAnalysis: false,
    });
    expect(detectDateCandidates(source)).toEqual([]);
  });

  it("returns candidates that pass the shared schema", () => {
    const result = detectDateCandidates(
      makeSource("The delivery deadline is 8 December 2026.")
    );
    expect(result).toHaveLength(1);
    for (const candidate of result) {
      expect(CandidateSchema.safeParse(candidate).success).toBe(true);
    }
  });

  it("generates stable candidate IDs", () => {
    const source = makeSource("The deadline is 8 Dec 2026.");
    expect(detectDateCandidates(source).map((x) => x.candidateId))
      .toEqual(detectDateCandidates(source).map((x) => x.candidateId));
  });

  it("generates different IDs for different sources", () => {
    const a = detectDateCandidates(makeSource(
      "The deadline is 8 Dec 2026.",
      { sourceId: "original-request" }
    ));
    const b = detectDateCandidates(makeSource(
      "The deadline is 8 Dec 2026.",
      { sourceId: "client-reply" }
    ));
    expect(a[0].candidateId).not.toBe(b[0].candidateId);
  });

  it("rejects invalid source input", () => {
    expect(() => detectDateCandidates(null))
      .toThrow("A valid source object is required.");
  });

  it("rejects an empty source ID", () => {
    expect(() => detectDateCandidates({
      sourceId: "",
      text: "The deadline is 2026-12-08.",
    })).toThrow("Source must contain a valid sourceId.");
  });

  it("rejects mismatched matching-text length", () => {
    expect(() => detectDateCandidates({
      sourceId: "source-original",
      text: "The deadline is 2026-12-08.",
      matchingText: "short",
    })).toThrow("Matching text must preserve source length.");
  });
});

describe("C9 multiline deadline context", () => {
  it("detects a date when the deadline label is on the previous line", () => {
    const text = "Project deadline:\n31 March 2027";

    const source = normaliseSource({
      sourceId: "c9-date-next-line",
      sourceType: "original",
      sequence: 0,
      text,
      acceptedForAnalysis: true,
    });

    const candidates = detectDateCandidates(source);
    const candidate = candidates.find(
      (item) => item.quote === "31 March 2027"
    );

    expect(candidate).toBeDefined();
    expect(text.slice(candidate.start, candidate.end))
      .toBe(candidate.quote);
  });

  it("does not carry deadline context across a blank line", () => {
    const text = "Project deadline:\n\n31 March 2027";

    const source = normaliseSource({
      sourceId: "c9-date-blank-line",
      sourceType: "original",
      sequence: 0,
      text,
      acceptedForAnalysis: true,
    });

    expect(detectDateCandidates(source)).toHaveLength(0);
  });
});
