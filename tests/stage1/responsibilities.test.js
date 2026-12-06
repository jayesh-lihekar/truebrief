import { describe, expect, it } from "vitest";

import { normaliseSource } from "../../src/engine/normalise.js";
import {
  detectResponsibilityCandidates,
} from "../../src/engine/detectors/responsibilities.js";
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

describe("TrueBrief Responsibilities Detector", () => {
  it("detects client responsibility for content", () => {
    const result = detectResponsibilityCandidates(
      makeSource("The client will provide content.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("Client provides content");
    expect(result[0].quote).toBe("The client will provide content");
  });

  it("detects client supplying images", () => {
    const result = detectResponsibilityCandidates(
      makeSource("The client supplies images.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("Client supplies images");
  });

  it("detects multiple resources assigned to one actor", () => {
    const result = detectResponsibilityCandidates(
      makeSource("Client will provide content and images.")
    );

    expect(result).toHaveLength(2);

    expect(result.map((item) => item.proposedValue)).toEqual([
      "Client provides content",
      "Client provides images",
    ]);
  });

  it("detects service provider handling hosting", () => {
    const result = detectResponsibilityCandidates(
      makeSource("Our agency handles hosting.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe(
      "Service provider handles hosting"
    );
  });

  it("treats we as the requester, not automatically as the agency", () => {
    const result = detectResponsibilityCandidates(
      makeSource("We will provide the images.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("Requester provides images");
  });

  it("detects first-person requester responsibility", () => {
    const result = detectResponsibilityCandidates(
      makeSource("I will provide the logo.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("Requester provides logo");
  });

  it("detects responsible for phrasing", () => {
    const result = detectResponsibilityCandidates(
      makeSource("The client is responsible for providing final content.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe(
      "Client is responsible for content"
    );
  });

  it("detects passive responsibility assignments", () => {
    const result = detectResponsibilityCandidates(
      makeSource("Images will be provided by the client.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe("Client provides images");
  });

  it("detects service provider in passive phrasing", () => {
    const result = detectResponsibilityCandidates(
      makeSource("Hosting will be managed by our agency.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe(
      "Service provider manages hosting"
    );
  });

  it("marks may commitments as hedges", () => {
    const result = detectResponsibilityCandidates(
      makeSource("The client may provide the logo.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].kind).toBe("hedge");
  });

  it("marks can commitments as hedges", () => {
    const result = detectResponsibilityCandidates(
      makeSource("The client can provide content.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].kind).toBe("hedge");
  });

  it("treats must commitments as concrete", () => {
    const result = detectResponsibilityCandidates(
      makeSource("The client must provide the domain.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].kind).toBe("concrete");
  });

  it("distinguishes client and service provider responsibilities", () => {
    const result = detectResponsibilityCandidates(
      makeSource(
        "The client provides content. Our agency manages hosting."
      )
    );

    expect(result).toHaveLength(2);

    expect(result.map((item) => item.proposedValue)).toEqual([
      "Client provides content",
      "Service provider manages hosting",
    ]);
  });

  it("detects product information responsibility", () => {
    const result = detectResponsibilityCandidates(
      makeSource("The client will prepare product information.")
    );

    expect(result).toHaveLength(1);
    expect(result[0].proposedValue).toBe(
      "Client prepares product information"
    );
  });

  it("does not infer responsibility from a resource mention alone", () => {
    const result = detectResponsibilityCandidates(
      makeSource("The client has content and images ready.")
    );

    expect(result).toEqual([]);
  });

  it("does not treat negative responsibility as an assignment", () => {
    const result = detectResponsibilityCandidates(
      makeSource("The client is not responsible for content.")
    );

    expect(result).toEqual([]);
  });

  it("does not treat won't provide as an assignment", () => {
    const result = detectResponsibilityCandidates(
      makeSource("The client won't provide images.")
    );

    expect(result).toEqual([]);
  });

  it("preserves original quotes and positions after emoji", () => {
    const source = makeSource(
      "🚀 The client will provide the logo."
    );

    const result = detectResponsibilityCandidates(source);

    expect(result).toHaveLength(1);

    expect(
      source.text.slice(result[0].start, result[0].end)
    ).toBe(result[0].quote);

    expect(result[0].quote).toBe("The client will provide the logo");
  });

  it("does not analyze excluded replies", () => {
    const source = makeSource(
      "The client will provide content.",
      {
        sourceType: "reply",
        sequence: 1,
        acceptedForAnalysis: false,
      }
    );

    expect(detectResponsibilityCandidates(source)).toEqual([]);
  });

  it("returns candidates that pass the shared schema", () => {
    const source = makeSource(
      "The client provides content and our agency manages hosting."
    );

    const result = detectResponsibilityCandidates(source);

    expect(result.length).toBeGreaterThan(0);

    for (const candidate of result) {
      expect(CandidateSchema.safeParse(candidate).success).toBe(true);
    }
  });

  it("generates stable candidate IDs", () => {
    const source = makeSource(
      "The client provides content."
    );

    const first = detectResponsibilityCandidates(source);
    const second = detectResponsibilityCandidates(source);

    expect(first.map((item) => item.candidateId)).toEqual(
      second.map((item) => item.candidateId)
    );
  });

  it("generates different IDs for different sources", () => {
    const first = detectResponsibilityCandidates(
      makeSource("The client provides content.", {
        sourceId: "original-request",
      })
    );

    const second = detectResponsibilityCandidates(
      makeSource("The client provides content.", {
        sourceId: "client-reply",
      })
    );

    expect(first[0].candidateId).not.toBe(second[0].candidateId);
  });

  it("rejects invalid source input", () => {
    expect(() => detectResponsibilityCandidates(null)).toThrow(
      "A valid source object is required."
    );
  });

  it("rejects an empty source ID", () => {
    expect(() =>
      detectResponsibilityCandidates({
        sourceId: "",
        text: "The client provides content.",
      })
    ).toThrow("Source must contain a valid sourceId.");
  });

  it("rejects mismatched matching text length", () => {
    expect(() =>
      detectResponsibilityCandidates({
        sourceId: "source-original",
        text: "The client provides content.",
        matchingText: "short",
      })
    ).toThrow("Matching text must preserve source length.");
  });
});

describe("Responsibility clause attribution regression - C2", () => {
  it("assigns content to the client, not the agency creating the design", () => {
    const source = makeSource(
      "The agency will create the design using content provided by the client."
    );

    const result = detectResponsibilityCandidates(source);

    expect(result.map((item) => item.proposedValue)).toEqual([
      "Service provider creates design",
      "Client provides content",
    ]);

    expect(result.map((item) => item.quote)).toEqual([
      "agency will create the design",
      "content provided by the client",
    ]);

    for (const candidate of result) {
      expect(
        source.text.slice(candidate.start, candidate.end)
      ).toBe(candidate.quote);
    }
  });
});

describe("C8 whitespace-flexible responsibility matching", () => {
  it("detects a multi-word action across a newline", () => {
    const text = "The agency will take\ncare of hosting.";
    const source = makeSource(text);
    const candidates = detectResponsibilityCandidates(source);

    const candidate = candidates.find(
      (item) => item.quote.includes("take\ncare of hosting")
    );

    expect(candidate).toBeDefined();
    expect(text.slice(candidate.start, candidate.end))
      .toBe(candidate.quote);
  });
});
