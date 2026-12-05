import { findQuoteMatches, normaliseForMatching } from "./normalise.js";
import { CandidateSchema, EvidenceSchema } from "../shared/schemas.js";

/**
 * Evidence verification (Stage 3).
 *
 * Takes candidates from the detectors (or an AI suggester) and the
 * source segments, and decides which candidates are backed by an
 * exact quote in the source text.
 *
 * Only verified candidates may reach the labeller.
 * Rejected candidates are returned with a reason and are counted.
 *
 * This module never changes its inputs and never assigns labels.
 */

export const REJECTION_REASONS = Object.freeze([
  "invalid_candidate",
  "duplicate_candidate_id",
  "unknown_source",
  "source_not_accepted",
  "position_out_of_range",
  "quote_mismatch",
  "quote_not_found",
  "ambiguous_quote",
  "empty_quote",
  "value_not_in_quote",
  "invalid_evidence",
]);

// AI-proposed values for these fields must be copied from the quote.
// Rule detectors are trusted to normalise values (e.g. 50k -> 50000,
// 10 Dec 2026 -> 2026-12-10).
const GROUNDED_FIELDS = new Set(["budget", "deadline"]);

function numericTokens(value) {
  return String(value).replace(/,/g, "").match(/\d+(?:\.\d+)?/g) ?? [];
}

function buildSourceMap(sources) {
  if (!Array.isArray(sources) || sources.length === 0) {
    throw new Error("At least one source segment is required.");
  }

  const map = new Map();

  for (const source of sources) {
    if (
      !source ||
      typeof source !== "object" ||
      typeof source.sourceId !== "string" ||
      typeof source.text !== "string"
    ) {
      throw new TypeError("Every source needs a sourceId and text.");
    }

    if (map.has(source.sourceId)) {
      throw new Error("Source IDs must be unique.");
    }

    map.set(source.sourceId, source);
  }

  return map;
}

function verifyOne(candidate, sourceMap) {
  const parsed = CandidateSchema.safeParse(candidate);

  if (!parsed.success) {
    return { ok: false, reason: "invalid_candidate" };
  }

  const item = parsed.data;
  const source = sourceMap.get(item.sourceId);

  if (!source) {
    return { ok: false, reason: "unknown_source" };
  }

  if (source.acceptedForAnalysis === false) {
    return { ok: false, reason: "source_not_accepted" };
  }

  let start;
  let end;

  if (item.start !== null && item.end !== null) {
    // Positioned candidate: the text at those positions must match.
    if (item.end > source.text.length) {
      return { ok: false, reason: "position_out_of_range" };
    }

    const actual = source.text.slice(item.start, item.end);

    if (normaliseForMatching(actual) !== normaliseForMatching(item.quote)) {
      return { ok: false, reason: "quote_mismatch" };
    }

    start = item.start;
    end = item.end;
  } else {
    // Unpositioned candidate (AI): the quote must appear exactly once.
    const matchingText =
      typeof source.matchingText === "string" &&
      source.matchingText.length === source.text.length
        ? source.matchingText
        : normaliseForMatching(source.text);

    const matches = findQuoteMatches(
      { sourceId: source.sourceId, text: source.text, matchingText },
      item.quote
    );

    if (matches.length === 0) {
      return { ok: false, reason: "quote_not_found" };
    }

    if (matches.length > 1) {
      return { ok: false, reason: "ambiguous_quote" };
    }

    start = matches[0].start;
    end = matches[0].end;
  }

  const exactQuote = source.text.slice(start, end);

  if (exactQuote.trim().length === 0) {
    return { ok: false, reason: "empty_quote" };
  }

  if (item.origin === "ai" && GROUNDED_FIELDS.has(item.fieldId)) {
    const inQuote = numericTokens(exactQuote);
    const grounded = numericTokens(item.proposedValue).every((token) =>
      inQuote.includes(token)
    );

    if (!grounded) {
      return { ok: false, reason: "value_not_in_quote" };
    }
  }

  const evidence = EvidenceSchema.safeParse({
    evidenceId: `ev-${item.candidateId}`,
    candidateId: item.candidateId,
    sourceId: item.sourceId,
    quote: exactQuote,
    start,
    end,
    extractedValue: item.proposedValue,
    origin: item.origin,
    verified: true,
  });

  if (!evidence.success) {
    return { ok: false, reason: "invalid_evidence" };
  }

  return { ok: true, candidate: item, evidence: evidence.data };
}

/**
 * Verify candidates against source segments.
 *
 * Returns:
 *   verified: [{ candidate, evidence }]
 *   rejected: [{ candidate, reason }]
 *   rejectedCount
 */
export function verifyCandidates(candidates, sources) {
  if (!Array.isArray(candidates)) {
    throw new TypeError("Candidates must be an array.");
  }

  const sourceMap = buildSourceMap(sources);
  const verified = [];
  const rejected = [];
  const seenIds = new Set();

  for (const candidate of candidates) {
    const id =
      candidate && typeof candidate === "object"
        ? candidate.candidateId
        : undefined;

    if (typeof id === "string") {
      if (seenIds.has(id)) {
        rejected.push({ candidate, reason: "duplicate_candidate_id" });
        continue;
      }

      seenIds.add(id);
    }

    const result = verifyOne(candidate, sourceMap);

    if (result.ok) {
      verified.push({ candidate: result.candidate, evidence: result.evidence });
    } else {
      rejected.push({ candidate, reason: result.reason });
    }
  }

  return { verified, rejected, rejectedCount: rejected.length };
}