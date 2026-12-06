import { describe, expect, it } from "vitest";

import { detectProjectDetailsCandidates } from "../../src/engine/detectors/project-details.js";
import { runAllDetectors, DETECTOR_IDS } from "../../src/engine/detectors/index.js";

function makeSource(text, sourceId = "project-details-source") {
  return {
    sourceId,
    sourceType: "original",
    sequence: 0,
    text,
    acceptedForAnalysis: true,
  };
}

function candidatesFor(text) {
  return detectProjectDetailsCandidates(makeSource(text));
}

function fieldsIn(candidates) {
  return new Set(candidates.map((candidate) => candidate.fieldId));
}

describe("project details detector", () => {
  it("detects an explicit project type", () => {
    const candidates = candidatesFor("We need an e-commerce website.");

    expect(fieldsIn(candidates)).toContain("projectType");
    expect(candidates.some((item) => item.proposedValue === "E-commerce website")).toBe(true);
  });

  it("detects content and asset mentions independently", () => {
    const candidates = candidatesFor(
      "The client has a logo and product photos ready."
    );

    expect(candidates.some((item) => item.fieldId === "contentAndAssets" && item.proposedValue === "Logo")).toBe(true);
    expect(candidates.some((item) => item.fieldId === "contentAndAssets" && item.proposedValue === "Product photographs")).toBe(true);
  });

  it("detects a named color palette as design direction", () => {
    const candidates = candidatesFor(
      "Use a navy and cream color palette."
    );

    expect(fieldsIn(candidates)).toContain("designDirection");
    expect(candidates.some((item) => item.quote.toLowerCase().includes("navy and cream"))).toBe(true);
  });

  it("supports both palette-first and color-first wording", () => {
    const paletteFirst = candidatesFor(
      "The color palette is navy and cream."
    );

    const colorsFirst = candidatesFor(
      "Use a navy and cream color palette."
    );

    expect(fieldsIn(paletteFirst)).toContain("designDirection");
    expect(fieldsIn(colorsFirst)).toContain("designDirection");
  });
  it("detects named technologies and hosting providers", () => {
    const candidates = candidatesFor(
      "Build with Next.js and deploy on Vercel."
    );

    expect(candidates.some((item) => item.fieldId === "technologyAndHosting" && item.proposedValue === "Next.js")).toBe(true);
    expect(candidates.some((item) => item.fieldId === "technologyAndHosting" && item.proposedValue === "Vercel")).toBe(true);
  });

  it("detects an explicit definition of done", () => {
    const candidates = candidatesFor(
      "The site is complete when all contact forms submit successfully."
    );

    expect(fieldsIn(candidates)).toContain("definitionOfDone");
  });

  it("detects a quantified revision policy", () => {
    const candidates = candidatesFor(
      "The package includes two rounds of revisions."
    );

    expect(fieldsIn(candidates)).toContain("revisionPolicy");
  });

  it("detects an explicitly stated target audience", () => {
    const candidates = candidatesFor(
      "The target audience is independent restaurant owners."
    );

    expect(fieldsIn(candidates)).toContain("targetAudience");
  });

  it("detects a defined post-launch support period", () => {
    const candidates = candidatesFor(
      "We include 30 days of post-launch support."
    );

    expect(fieldsIn(candidates)).toContain("supportAndMaintenance");
  });

  it("preserves exact original source quotes and positions", () => {
    const text = "Build with Next.js and deploy on Vercel.";
    const candidates = candidatesFor(text);

    expect(candidates.length).toBeGreaterThan(0);

    for (const candidate of candidates) {
      expect(text.slice(candidate.start, candidate.end)).toBe(candidate.quote);
      expect(candidate.origin).toBe("rules");
      expect(candidate.detectorId).toBe("project-details-detector");
    }
  });

  it("does not treat vague design adjectives as concrete design direction", () => {
    const candidates = candidatesFor(
      "We need a modern, clean website."
    );

    expect(
      candidates.some((item) => item.fieldId === "designDirection")
    ).toBe(false);
  });

  it("does not infer a target audience from a generic business request", () => {
    const candidates = candidatesFor(
      "We need a website for our own business."
    );

    expect(
      candidates.some((item) => item.fieldId === "targetAudience")
    ).toBe(false);
  });

  it("returns no candidates for a source excluded from analysis", () => {
    const candidates = detectProjectDetailsCandidates({
      ...makeSource("We need a website."),
      acceptedForAnalysis: false,
    });

    expect(candidates).toEqual([]);
  });

  it("is registered in the central detector registry", () => {
    expect(DETECTOR_IDS).toContain("project-details-detector");

    const source = makeSource(
      "We need a web application built with Next.js.",
      "registry-project-details"
    );

    const candidates = runAllDetectors(source);

    expect(
      candidates.some(
        (item) =>
          item.detectorId === "project-details-detector" &&
          item.fieldId === "projectType"
      )
    ).toBe(true);
  });
});

describe("C8 whitespace-flexible project detail matching", () => {
  it("detects target audience across newline and repeated spaces", () => {
    const examples = [
      "The target\naudience is independent restaurant owners.",
      "The target  audience is independent restaurant owners.",
    ];

    for (const text of examples) {
      const candidates = candidatesFor(text);

      const candidate = candidates.find(
        (item) => item.fieldId === "targetAudience"
      );

      expect(candidate).toBeDefined();
      expect(candidate.quote).toContain("audience");
      expect(text.slice(candidate.start, candidate.end))
        .toBe(candidate.quote);
    }
  });
});
