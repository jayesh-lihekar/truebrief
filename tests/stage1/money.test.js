import { describe, expect, it } from "vitest";

import { normaliseSource } from "../../src/engine/normalise.js";
import { detectMoneyCandidates } from "../../src/engine/detectors/money.js";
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

describe("TrueBrief Money Detector", () => {
  it("detects rupee symbol amounts", () => {
    const result = detectMoneyCandidates(
      makeSource("The project budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 50000");
    expect(result[0].quote).toBe("ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000");
  });

  it("detects actual rupee Unicode symbol", () => {
    const result = detectMoneyCandidates(
      makeSource("The project budget is \u20B950,000.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 50000");
    expect(result[0].quote).toBe("\u20B950,000");
  });
  it("detects Rs. amounts", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is Rs. 50,000.")
    );

    expect(result[0].proposedValue).toBe("INR 50000");
  });

  it("detects INR amounts with Indian comma grouping", () => {
    const result = detectMoneyCandidates(
      makeSource("The project budget is INR 1,50,000.")
    );

    expect(result[0].proposedValue).toBe("INR 150000");
  });

  it("detects USD amounts", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is $2,500.")
    );

    expect(result[0].proposedValue).toBe("USD 2500");
  });

  it("detects actual euro Unicode symbol", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is \u20AC700.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("EUR 700");
    expect(result[0].quote).toBe("\u20AC700");
  });
  it("detects GBP amounts", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is Ãƒâ€šÃ‚Â£500.")
    );

    expect(result[0].proposedValue).toBe("GBP 500");
  });

  it("detects the actual GBP pound symbol", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is \u00A3500.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("GBP 500");
    expect(result[0].quote).toBe("\u00A3500");
  });
  it("detects EUR amounts", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬700.")
    );

    expect(result[0].proposedValue).toBe("EUR 700");
  });

  it("detects k multiplier with budget context", () => {
    const result = detectMoneyCandidates(
      makeSource("Our budget is 50k.")
    );

    expect(result[0].proposedValue).toBe("50000");
  });

  it("detects lakh multiplier", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is 1.5 lakh.")
    );

    expect(result[0].proposedValue).toBe("INR 150000");
  });

  it("detects crore multiplier", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is 2 crore.")
    );

    expect(result[0].proposedValue).toBe("INR 20000000");
  });

  it("detects amounts with rupees suffix", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is 50000 rupees.")
    );

    expect(result[0].proposedValue).toBe("INR 50000");
  });

  it("detects plain numeric budget when context is explicit", () => {
    const result = detectMoneyCandidates(
      makeSource("The approved project budget is 75000.")
    );

    expect(result[0].proposedValue).toBe("75000");
  });

  it("does not assume a currency for plain numbers", () => {
    const result = detectMoneyCandidates(
      makeSource("Our project budget is 50000.")
    );

    expect(result[0].proposedValue).toBe("50000");
    expect(result[0].proposedValue).not.toContain("INR");
  });

  it("ignores unrelated numbers without budget context", () => {
    const result = detectMoneyCandidates(
      makeSource("The website has 50000 visitors.")
    );

    expect(result).toEqual([]);
  });

  it("ignores page counts near a budget amount", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000 for 5 pages.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 50000");
  });

  it("ignores percentages near a budget amount", () => {
    const result = detectMoneyCandidates(
      makeSource("Budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000 with a 10% contingency.")
    );

    expect(result).toHaveLength(1);
  });

  it("does not extract date fragments as monetary values", () => {
    const result = detectMoneyCandidates(
      makeSource("Deadline is 08/12/2026 and budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 50000");
  });

  it("detects two separate monetary amounts", () => {
    const result = detectMoneyCandidates(
      makeSource("Initial budget ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000; revised budget ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹70,000.")
    );

    expect(result).toHaveLength(2);
    expect(result.map((item) => item.proposedValue)).toEqual([
      "INR 50000",
      "INR 70000",
    ]);
  });

  it("preserves original source quote and position", () => {
    const source = makeSource(
      "ÃƒÂ°Ã…Â¸Ã…Â¡Ã¢â€šÂ¬ The project budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹1,50,000."
    );

    const result = detectMoneyCandidates(source);

    expect(result).toHaveLength(1);

    const candidate = result[0];

    expect(
      source.text.slice(candidate.start, candidate.end)
    ).toBe(candidate.quote);

    expect(candidate.quote).toBe("ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹1,50,000");
  });

  it("does not analyze excluded replies", () => {
    const source = makeSource(
      "The project budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000.",
      {
        sourceType: "reply",
        sequence: 1,
        acceptedForAnalysis: false,
      }
    );

    expect(detectMoneyCandidates(source)).toEqual([]);
  });

  it("returns candidates that pass the shared schema", () => {
    const source = makeSource(
      "The project budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000."
    );

    const result = detectMoneyCandidates(source);

    expect(result).toHaveLength(1);

    for (const candidate of result) {
      expect(CandidateSchema.safeParse(candidate).success).toBe(true);
    }
  });

  it("generates stable candidate IDs", () => {
    const source = makeSource(
      "The budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000."
    );

    const first = detectMoneyCandidates(source);
    const second = detectMoneyCandidates(source);

    expect(first.map((item) => item.candidateId)).toEqual(
      second.map((item) => item.candidateId)
    );
  });

  it("generates different IDs for different sources", () => {
    const first = detectMoneyCandidates(
      makeSource("The budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000.", {
        sourceId: "original-request",
      })
    );

    const second = detectMoneyCandidates(
      makeSource("The budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000.", {
        sourceId: "client-reply",
      })
    );

    expect(first[0].candidateId).not.toBe(second[0].candidateId);
  });

  it("rejects invalid source input", () => {
    expect(() => detectMoneyCandidates(null)).toThrow(
      "A valid source object is required."
    );
  });

  it("rejects an empty source ID", () => {
    expect(() =>
      detectMoneyCandidates({
        sourceId: "",
        text: "Budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000.",
      })
    ).toThrow("Source must contain a valid sourceId.");
  });

  it("rejects mismatched matching text length", () => {
    expect(() =>
      detectMoneyCandidates({
        sourceId: "source-original",
        text: "Budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000.",
        matchingText: "short",
      })
    ).toThrow("Matching text must preserve source length.");
  });
});

describe("Money calendar-date regression", () => {
  it("does not extract day and year from a date near a budget", () => {
    const result = detectMoneyCandidates(
      makeSource(
        "The deadline is 8 December 2026 and the budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000."
      )
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 50000");
  });

  it("does not extract month-first date fragments", () => {
    const result = detectMoneyCandidates(
      makeSource(
        "Deadline is December 8, 2026 and budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000."
      )
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 50000");
  });

  it("does not interpret a page count in a previous sentence as money", () => {
    const result = detectMoneyCandidates(
      makeSource(
        "Build a 5-page website. The project budget is ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹50,000."
      )
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 50000");
  });
});


describe("Money range regression - C5", () => {
  it("detects an INR range with a hyphen as one candidate", () => {
    const result = detectMoneyCandidates(
      makeSource("The project budget is INR 5,000-8,000.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 5000\u20138000");
    expect(result[0].quote).toBe("INR 5,000-8,000");
  });

  it("detects a range with repeated currency tokens", () => {
    const result = detectMoneyCandidates(
      makeSource("Budget is INR 5,000 - INR 8,000.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 5000\u20138000");
    expect(result[0].quote).toBe("INR 5,000 - INR 8,000");
  });

  it("detects a range with a currency suffix", () => {
    const result = detectMoneyCandidates(
      makeSource("The project budget is 5000 to 8000 rupees.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 5000\u20138000");
  });

  it("does not assume currency for a plain numeric range", () => {
    const result = detectMoneyCandidates(
      makeSource("The project budget is 5000 to 8000.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("5000\u20138000");
    expect(result[0].proposedValue).not.toContain("INR");
  });

  it("normalizes a shared k multiplier across both endpoints", () => {
    const result = detectMoneyCandidates(
      makeSource("The project budget is 5-8k.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("5000\u20138000");
  });

  it("normalizes lakh multipliers across both endpoints", () => {
    const result = detectMoneyCandidates(
      makeSource("The project budget is 1.5-2 lakh.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("150000\u2013200000");
  });

  it("keeps separate budgets separate from a range", () => {
    const result = detectMoneyCandidates(
      makeSource(
        "Initial budget INR 5,000-8,000; revised budget INR 9,000."
      )
    );

    expect(result).toHaveLength(2);

    expect(result.map((item) => item.proposedValue)).toEqual([
      "INR 5000\u20138000",
      "INR 9000",
    ]);
  });

  it("preserves exact source quotes and positions for a range", () => {
    const source = makeSource(
      "Launch \u{1F680} with budget INR 5,000 - 8,000."
    );

    const result = detectMoneyCandidates(source);

    expect(result).toHaveLength(1);

    expect(
      source.text.slice(result[0].start, result[0].end)
    ).toBe(result[0].quote);

    expect(result[0].quote).toBe("INR 5,000 - 8,000");
  });

  it("does not extract page-count ranges as money", () => {
    const result = detectMoneyCandidates(
      makeSource(
        "The project budget is INR 50,000 and the website should have 5-7 pages."
      )
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 50000");
  });

  it("does not extract calendar date ranges as money", () => {
    const result = detectMoneyCandidates(
      makeSource(
        "Deadline is 5-7 December 2026; project budget is INR 50,000."
      )
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("INR 50000");
  });

  it("does not combine a range with incompatible currencies", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is USD 5,000-EUR 8,000.")
    );

    expect(result).toHaveLength(2);

    expect(result.map((item) => item.proposedValue)).toEqual([
      "USD 5000",
      "EUR 8000",
    ]);
  });

  it("returns range candidates that pass the shared schema", () => {
    const result = detectMoneyCandidates(
      makeSource("The budget is INR 5,000-8,000.")
    );

    expect(result).toHaveLength(1);
    expect(CandidateSchema.safeParse(result[0]).success).toBe(true);
  });
});

describe("C9 multiline budget context", () => {
  it("detects an amount when the budget label is on the previous line", () => {
    const text = "Project budget:\n50000";

    const source = normaliseSource({
      sourceId: "c9-budget-next-line",
      sourceType: "original",
      sequence: 0,
      text,
      acceptedForAnalysis: true,
    });

    const candidates = detectMoneyCandidates(source);
    const candidate = candidates.find(
      (item) => item.quote === "50000"
    );

    expect(candidate).toBeDefined();
    expect(text.slice(candidate.start, candidate.end))
      .toBe(candidate.quote);
  });

  it("does not carry budget context across a blank line", () => {
    const text = "Project budget:\n\n50000";

    const source = normaliseSource({
      sourceId: "c9-budget-blank-line",
      sourceType: "original",
      sequence: 0,
      text,
      acceptedForAnalysis: true,
    });

    expect(detectMoneyCandidates(source)).toHaveLength(0);
  });
});
