import { describe, expect, it } from "vitest";

import { normaliseSource } from "../../src/engine/normalise.js";
import { detectFeatureCandidates } from "../../src/engine/detectors/features.js";
import { CandidateSchema } from "../../src/shared/schemas.js";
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

describe("TrueBrief Feature Lexicon", () => {
  it("contains feature definitions", () => {
    expect(FEATURE_LEXICON.length).toBeGreaterThan(0);
  });

  it("contains unique feature IDs", () => {
    const ids = FEATURE_LEXICON.map((feature) => feature.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("contains canonical names and aliases", () => {
    for (const feature of FEATURE_LEXICON) {
      expect(feature.canonical.length).toBeGreaterThan(0);
      expect(feature.aliases.length).toBeGreaterThan(0);
    }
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

describe("TrueBrief Feature Detector", () => {
  it("detects a contact form", () => {
    const source = makeSource("Build a website with a contact form.");
    const candidates = detectFeatureCandidates(source);

    expect(candidates).toHaveLength(1);
    expect(candidates[0].fieldId).toBe("features");
    expect(candidates[0].proposedValue).toBe("Contact form");
    expect(candidates[0].quote).toBe("contact form");
    expect(candidates[0].kind).toBe("concrete");
  });

  it("detects multiple different features", () => {
    const source = makeSource(
      "Add a contact form, user registration, and online payment."
    );

    const candidates = detectFeatureCandidates(source);

    expect(candidates.map((item) => item.proposedValue)).toEqual([
      "Contact form",
      "User registration",
      "Payment integration",
    ]);
  });

  it("detects aliases without case sensitivity", () => {
    const source = makeSource("Users can SIGN IN and SIGN UP.");

    const candidates = detectFeatureCandidates(source);

    expect(candidates.map((item) => item.proposedValue)).toEqual([
      "User authentication",
      "User registration",
    ]);
  });

  it("prefers Google login over the shorter login alias", () => {
    const source = makeSource("The website needs Google login.");

    const candidates = detectFeatureCandidates(source);

    expect(candidates).toHaveLength(1);
    expect(candidates[0].proposedValue).toBe("Social login");
    expect(candidates[0].quote).toBe("Google login");
  });

  it("prefers admin dashboard over the shorter dashboard alias", () => {
    const source = makeSource("Create an admin dashboard.");

    const candidates = detectFeatureCandidates(source);

    expect(candidates).toHaveLength(1);
    expect(candidates[0].proposedValue).toBe("Dashboard");
    expect(candidates[0].quote).toBe("admin dashboard");
  });

  it("prefers analytics dashboard over the shorter dashboard alias", () => {
    const source = makeSource("Add an analytics dashboard.");

    const candidates = detectFeatureCandidates(source);

    expect(candidates).toHaveLength(1);
    expect(candidates[0].proposedValue).toBe("Analytics");
    expect(candidates[0].quote).toBe("analytics dashboard");
  });

  it("detects booking and appointment scheduling", () => {
    const source = makeSource(
      "We need appointment scheduling for customers."
    );

    const candidates = detectFeatureCandidates(source);

    expect(candidates).toHaveLength(1);
    expect(candidates[0].proposedValue).toBe("Booking system");
  });

  it("detects repeated feature occurrences", () => {
    const source = makeSource(
      "Add a login page and a separate login for administrators."
    );

    const candidates = detectFeatureCandidates(source);

    expect(candidates).toHaveLength(2);
    expect(candidates[0].start).not.toBe(candidates[1].start);
  });

  it("does not detect aliases inside larger words", () => {
    const source = makeSource(
      "Build a blogging platform and a searchable page."
    );

    expect(detectFeatureCandidates(source)).toHaveLength(0);
  });

  it("preserves exact original text and offsets", () => {
    const source = makeSource(
      "🚀 Build a contact us form for customers."
    );

    const candidates = detectFeatureCandidates(source);

    expect(candidates).toHaveLength(1);

    const candidate = candidates[0];

    expect(
      source.text.slice(candidate.start, candidate.end)
    ).toBe(candidate.quote);

    expect(candidate.quote).toBe("contact us form");
  });

  it("does not analyze an excluded reply", () => {
    const source = makeSource(
      "Add a payment gateway.",
      {
        sourceType: "reply",
        sequence: 1,
        acceptedForAnalysis: false,
      }
    );

    expect(detectFeatureCandidates(source)).toEqual([]);
  });

  it("produces candidates that pass the shared schema", () => {
    const source = makeSource(
      "Add login, a dashboard, and a contact form."
    );

    const candidates = detectFeatureCandidates(source);

    expect(candidates.length).toBeGreaterThan(0);

    for (const candidate of candidates) {
      expect(CandidateSchema.safeParse(candidate).success).toBe(true);
    }
  });

  it("does not invent features from vague design language", () => {
    const source = makeSource(
      "Make the website modern, clean, and professional."
    );

    expect(detectFeatureCandidates(source)).toEqual([]);
  });

  it("rejects invalid source objects", () => {
    expect(() => detectFeatureCandidates(null)).toThrow(
      "A valid source object is required."
    );
  });

  it("rejects a source with a missing source ID", () => {
    expect(() =>
      detectFeatureCandidates({
        sourceId: "",
        text: "Add a contact form.",
      })
    ).toThrow("Source must contain a valid sourceId.");
  });

  it("rejects mismatched matching-text length", () => {
    expect(() =>
      detectFeatureCandidates({
        sourceId: "source-original",
        text: "Add a contact form.",
        matchingText: "short",
      })
    ).toThrow("Matching text must preserve source length.");
  });

  it("generates deterministic candidate IDs", () => {
    const source = makeSource(
      "Add a login and a dashboard."
    );

    const first = detectFeatureCandidates(source);
    const second = detectFeatureCandidates(source);

    expect(first.map((item) => item.candidateId)).toEqual(
      second.map((item) => item.candidateId)
    );

    expect(new Set(first.map((item) => item.candidateId)).size).toBe(
      first.length
    );
  });
});


describe("Feature candidate identity across sources", () => {
  it("uses source-specific candidate IDs", () => {
    const first = detectFeatureCandidates(
      makeSource("Add a login feature.", {
        sourceId: "original-request",
      })
    );

    const second = detectFeatureCandidates(
      makeSource("Add a login feature.", {
        sourceId: "client-reply",
      })
    );

    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(first[0].candidateId).not.toBe(second[0].candidateId);
  });
});