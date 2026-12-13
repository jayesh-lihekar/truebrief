import { CandidateSchema } from "../../shared/schemas.js";
import { normaliseForMatching } from "../normalise.js";

import { detectVagueCandidates } from "./vague.js";
import { detectFeatureCandidates } from "./features.js";
import { detectDateCandidates } from "./dates.js";
import { detectMoneyCandidates } from "./money.js";
import { detectPageCandidates } from "./pages.js";
import { detectResponsibilityCandidates } from "./responsibilities.js";
import { detectResponsibilityFieldMappingCandidates } from "./responsibilities.js";
import { detectProjectDetailsCandidates } from "./project-details.js";

const DETECTORS = Object.freeze([
  {
    id: "vague-detector",
    detect: detectVagueCandidates,
  },
  {
    id: "feature-detector",
    detect: detectFeatureCandidates,
  },
  {
    id: "date-detector",
    detect: detectDateCandidates,
  },
  {
    id: "money-detector",
    detect: detectMoneyCandidates,
  },
  {
    id: "page-scope-detector",
    detect: detectPageCandidates,
  },
  {
    id: "responsibility-detector",
    detect: detectResponsibilityCandidates,
  },
  {
    id: "responsibility-field-mapping-detector",
    detect: detectResponsibilityFieldMappingCandidates,
  },
  {
    id: "project-details-detector",
    detect: detectProjectDetailsCandidates,
  },
]);

export const DETECTOR_IDS = Object.freeze(
  DETECTORS.map((detector) => detector.id)
);

function validateSource(source) {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new TypeError("A valid source object is required.");
  }

  if (typeof source.sourceId !== "string" || !source.sourceId.trim()) {
    throw new Error("Source must contain a valid sourceId.");
  }

  if (typeof source.text !== "string" || source.text.length === 0) {
    throw new Error("Source text cannot be empty.");
  }

  if (source.acceptedForAnalysis === false) {
    return false;
  }

  if (
    typeof source.matchingText === "string" &&
    source.matchingText.length !== source.text.length
  ) {
    throw new Error("Matching text must preserve source length.");
  }

  return true;
}

/**
 * Find the character ranges of sentences that are questions.
 *
 * A sentence ends at ".", "!", a line break, or a "?" that is followed by
 * whitespace or the end of the text. A "?" inside a statement, such as
 * "(or less?)", does not end the sentence, so that statement is kept.
 */
export function findQuestionRanges(text) {
  const ranges = [];
  let sentenceStart = 0;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = index + 1 < text.length ? text[index + 1] : "";

    if (character === "?" && (next === "" || /\s/.test(next))) {
      ranges.push({ start: sentenceStart, end: index + 1 });
      sentenceStart = index + 1;
    } else if (character === "." || character === "!" || character === "\n") {
      // Keep decimals and names such as "Next.js" inside one sentence.
      if (character === "." && next !== "" && !/\s/.test(next)) continue;
      sentenceStart = index + 1;
    }
  }

  return ranges;
}

function isInsideQuestion(candidate, questionRanges) {
  return questionRanges.some(
    (range) => candidate.start >= range.start && candidate.end <= range.end
  );
}

// Phrases that contain a negative word but still state a requirement,
// such as a deadline or budget limit.
const NEGATION_EXCEPTIONS =
  /\b(?:no|not)\s+(?:later|more|less|earlier|over|above|below)\s+than\b|\bnot\s+exceeding\b/g;

const NEGATION_BEFORE =
  /\b(?:no|not|never|without|don't|dont|do not|doesn't|does not|won't|will not|isn't|aren't)\b/;

const NEGATION_AFTER =
  /^[^,;.!?\n]{0,30}?\b(?:(?:is|are)\s+not|isn't|aren't)\s+(?:needed|required|necessary)\b/;

// A technology mentioned only as something to leave behind.
const REJECTED_TECH_BEFORE =
  /(?:\b(?:migrate|migrating|move|moving|switch|switching)\s+(?:away\s+)?from|\bget\s+rid\s+of|\breplace|\b(?:previous|former|old)\b[^,;]*\bused|\bused\s+to\s+use)\s+$/;

const REJECTED_TECH_AFTER =
  /^[^.!?;\n]*\b(?:(?:move|moving|migrate|migrating|switch|switching)\s+away\s+from|get\s+rid\s+of|replace)\s+(?:it|that|this|them)\b/;

function clauseStartBefore(text, position) {
  let start = 0;
  const boundary = /[,;.!?\n]|\bbut\b|\binstead\b/g;
  let match;

  while ((match = boundary.exec(text)) !== null && match.index < position) {
    start = match.index + match[0].length;
  }

  return start;
}

/**
 * True when a concrete candidate is stated as not wanted:
 * "No login is needed", "We do not want a blog", "without hosting",
 * or a technology the client wants to move away from.
 */
export function isNegatedOrRejected(candidate, matchingText) {
  const clauseStart = clauseStartBefore(matchingText, candidate.start);
  const before = matchingText
    .slice(clauseStart, candidate.start)
    .replace(NEGATION_EXCEPTIONS, " ");
  const after = matchingText.slice(candidate.end);

  if (NEGATION_BEFORE.test(before) || NEGATION_AFTER.test(after)) {
    return true;
  }

  if (candidate.fieldId === "technologyAndHosting") {
    const sentenceStart = Math.max(
      matchingText.lastIndexOf(".", candidate.start - 1),
      matchingText.lastIndexOf("\n", candidate.start - 1)
    ) + 1;
    const sentenceBefore = matchingText.slice(sentenceStart, candidate.start);

    if (
      REJECTED_TECH_BEFORE.test(sentenceBefore) ||
      REJECTED_TECH_AFTER.test(after)
    ) {
      return true;
    }
  }

  return false;
}

function validateCandidate(candidate, detector, source) {
  const parsed = CandidateSchema.safeParse(candidate);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");

    throw new Error(
      `${detector.id} produced an invalid candidate: ${details}`
    );
  }

  const validCandidate = parsed.data;

  if (validCandidate.detectorId !== detector.id) {
    throw new Error(
      `${detector.id} returned a candidate with an incorrect detectorId.`
    );
  }

  if (validCandidate.sourceId !== source.sourceId) {
    throw new Error(
      `${detector.id} returned a candidate for the wrong source.`
    );
  }

  if (
    validCandidate.start < 0 ||
    validCandidate.end > source.text.length ||
    validCandidate.end <= validCandidate.start
  ) {
    throw new Error(
      `${detector.id} returned invalid source positions.`
    );
  }

  const actualQuote = source.text.slice(
    validCandidate.start,
    validCandidate.end
  );

  if (actualQuote !== validCandidate.quote) {
    throw new Error(
      `${detector.id} returned a quote that does not match the original source.`
    );
  }

  return validCandidate;
}

/**
 * Runs all eight rule-based detectors for one source.
 *
 * Returns schema-validated candidates sorted by source position.
 * It does not verify semantic truth or assign requirement labels.
 */
export function runAllDetectors(source, extraDetectors = []) {
  const accepted = validateSource(source);

  if (!accepted) {
    return [];
  }

  const candidates = [];
  const candidateIds = new Set();
  // Questions ask for information; they are not client statements.
  const questionRanges = findQuestionRanges(source.text);
  const matchingText = normaliseForMatching(source.text);

  for (const detector of [...DETECTORS, ...extraDetectors]) {
    const detected = detector.detect(source);

    if (!Array.isArray(detected)) {
      throw new Error(`${detector.id} did not return an array.`);
    }

    for (const candidate of detected) {
      const validCandidate = validateCandidate(
        candidate,
        detector,
        source
      );

      if (candidateIds.has(validCandidate.candidateId)) {
        throw new Error(
          `Duplicate candidateId detected: ${validCandidate.candidateId}`
        );
      }

      if (
        validCandidate.kind === "concrete" &&
        (isInsideQuestion(validCandidate, questionRanges) ||
          isNegatedOrRejected(validCandidate, matchingText))
      ) {
        continue;
      }

      candidateIds.add(validCandidate.candidateId);
      candidates.push(validCandidate);
    }
  }

  candidates.sort((a, b) =>
    a.start - b.start ||
    a.end - b.end ||
    a.detectorId.localeCompare(b.detectorId) ||
    a.candidateId.localeCompare(b.candidateId)
  );

  return candidates;
}

/**
 * Runs all detectors over multiple source segments.
 *
 * Source IDs and candidate IDs must remain unique across the collection.
 */
export function runAllDetectorsForSources(sources, options = {}) {
  if (!Array.isArray(sources) || sources.length === 0) {
    throw new Error("At least one source segment is required.");
  }

  const sourceIds = sources.map((source) => source?.sourceId);

  if (
    sourceIds.some(
      (sourceId) =>
        typeof sourceId !== "string" || !sourceId.trim()
    )
  ) {
    throw new Error("Every source must contain a valid sourceId.");
  }

  if (new Set(sourceIds).size !== sourceIds.length) {
    throw new Error("Source IDs must be unique.");
  }

  const candidates = sources.flatMap((source) =>
    runAllDetectors(source, options.extraDetectors ?? [])
  );

  const candidateIds = candidates.map(
    (candidate) => candidate.candidateId
  );

  if (new Set(candidateIds).size !== candidateIds.length) {
    throw new Error("Candidate IDs must be unique across all sources.");
  }

  return candidates;
}