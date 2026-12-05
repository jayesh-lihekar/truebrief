import { describe, expect, it } from "vitest";

import { normaliseSource } from "../../src/engine/normalise.js";

import {
  detectResponsibilityCandidates,
  detectResponsibilityFieldMappingCandidates,
} from "../../src/engine/detectors/responsibilities.js";

import {
  DETECTOR_IDS,
  runAllDetectors,
} from "../../src/engine/detectors/index.js";

import { CandidateSchema } from "../../src/shared/schemas.js";

function makeSource(text, options = {}) {
  return normaliseSource({
    sourceId: options.sourceId ?? "mapping-source",
    sourceType: options.sourceType ?? "original",
    sequence: options.sequence ?? 0,
    text,
    acceptedForAnalysis: options.acceptedForAnalysis ?? true,
  });
}

function mapText(text, options = {}) {
  return detectResponsibilityFieldMappingCandidates(
    makeSource(text, options)
  );
}

describe("C4 responsibility-to-field mapping", () => {
  it("maps content resources to contentAndAssets", () => {
    const result = mapText(
      "The client will provide content, images, logo and product information."
    );

    const values = result.map((item) => item.proposedValue);

    expect(values).toEqual(
      expect.arrayContaining([
        "Client provides content",
        "Client provides images",
        "Client provides logo",
        "Client provides product information",
      ])
    );

    expect(result.every((item) => item.fieldId === "contentAndAssets")).toBe(true);
  });

  it("maps domain, hosting, server and SSL to technologyAndHosting", () => {
    const result = mapText(
      "Our agency will provide the domain, hosting, server and SSL."
    );

    const values = result.map((item) => item.proposedValue);

    expect(values).toEqual(
      expect.arrayContaining([
        "Service provider provides domain name",
        "Service provider provides hosting",
        "Service provider provides server",
        "Service provider provides SSL certificate",
      ])
    );

    expect(result.every((item) => item.fieldId === "technologyAndHosting")).toBe(true);
  });

  it("maps maintenance responsibility to supportAndMaintenance", () => {
    const result = mapText(
      "Our agency handles website maintenance."
    );

    expect(result).toHaveLength(1);
    expect(result[0].fieldId).toBe("supportAndMaintenance");
    expect(result[0].proposedValue).toBe("Service provider handles website maintenance");
  });

  it("does not cross-map design or development responsibilities", () => {
    const result = mapText(
      "Our agency will create the design and development."
    );

    expect(result).toEqual([]);
  });

  it("does not map resource mentions without explicit responsibility", () => {
    const result = mapText(
      "The client has content and images ready."
    );

    expect(result).toEqual([]);
  });

  it("preserves hedge status when mapping a responsibility", () => {
    const result = mapText(
      "The client may provide content."
    );

    expect(result).toHaveLength(1);
    expect(result[0].fieldId).toBe("contentAndAssets");
    expect(result[0].kind).toBe("hedge");
  });

  it("preserves exact source quotes and positions", () => {
    const source = makeSource(
      "The client will provide the logo."
    );

    const result = detectResponsibilityFieldMappingCandidates(source);

    expect(result).toHaveLength(1);
    expect(result[0].quote).toBe("The client will provide the logo");

    for (const candidate of result) {
      expect(
        source.text.slice(candidate.start, candidate.end)
      ).toBe(candidate.quote);
    }
  });

  it("produces candidates that pass CandidateSchema", () => {
    const result = mapText(
      "The client provides content and our agency manages hosting."
    );

    expect(result.length).toBeGreaterThan(0);

    for (const candidate of result) {
      expect(CandidateSchema.safeParse(candidate).success).toBe(true);
    }
  });

  it("does not change the original responsibility detector output", () => {
    const source = makeSource(
      "The client will provide content."
    );

    const original = detectResponsibilityCandidates(source);
    const mapped = detectResponsibilityFieldMappingCandidates(source);

    expect(original).toHaveLength(1);
    expect(original[0].fieldId).toBe("responsibilities");

    expect(mapped).toHaveLength(1);
    expect(mapped[0].fieldId).toBe("contentAndAssets");
  });

  it("returns no mapped candidates for an excluded source", () => {
    const source = makeSource(
      "The client will provide content.",
      { acceptedForAnalysis: false }
    );

    expect(detectResponsibilityFieldMappingCandidates(source)).toEqual([]);
  });

  it("generates stable and source-specific mapped candidate IDs", () => {
    const firstSource = makeSource(
      "The client will provide content.",
      { sourceId: "original-request" }
    );

    const secondSource = makeSource(
      "The client will provide content.",
      { sourceId: "client-reply" }
    );

    const first = detectResponsibilityFieldMappingCandidates(firstSource);
    const repeated = detectResponsibilityFieldMappingCandidates(firstSource);
    const second = detectResponsibilityFieldMappingCandidates(secondSource);

    expect(first.map((item) => item.candidateId)).toEqual(
      repeated.map((item) => item.candidateId)
    );

    expect(first[0].candidateId).not.toBe(second[0].candidateId);
  });

  it("runs through the central detector registry", () => {
    expect(DETECTOR_IDS).toContain(
      "responsibility-field-mapping-detector"
    );

    const source = makeSource(
      "The client will provide content and our agency manages hosting."
    );

    const result = runAllDetectors(source);

    expect(
      result.some(
        (item) =>
          item.detectorId === "responsibility-field-mapping-detector" &&
          item.fieldId === "contentAndAssets"
      )
    ).toBe(true);

    expect(
      result.some(
        (item) =>
          item.detectorId === "responsibility-field-mapping-detector" &&
          item.fieldId === "technologyAndHosting"
      )
    ).toBe(true);
  });
});