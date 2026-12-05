import { FEATURE_LEXICON } from "../data/featureLexicon.js";
import { normaliseForMatching } from "../normalise.js";

/**
 * Checks whether a character is part of an English word.
 */
function isWordCharacter(character) {
  return Boolean(character && /[a-z0-9]/i.test(character));
}

/**
 * Finds every whole-alias occurrence.
 * Matching is case-insensitive and preserves original positions.
 */
function findAliasPositions(text, alias) {
  const matches = [];
  let cursor = 0;

  while (cursor < text.length) {
    const start = text.indexOf(alias, cursor);

    if (start === -1) {
      break;
    }

    const end = start + alias.length;

    const before = start > 0 ? text[start - 1] : "";
    const after = end < text.length ? text[end] : "";

    const leftBoundary =
      !isWordCharacter(alias[0]) || !isWordCharacter(before);

    const rightBoundary =
      !isWordCharacter(alias[alias.length - 1]) ||
      !isWordCharacter(after);

    if (leftBoundary && rightBoundary) {
      matches.push({ start, end });
    }

    cursor = start + 1;
  }

  return matches;
}

/**
 * Detects concrete feature candidates in one normalized source.
 *
 * This detector does not classify requirements.
 * It only creates evidence-backed observations.
 */
function stableHash(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}
export function detectFeatureCandidates(source) {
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
    return [];
  }

  const matchingText =
    typeof source.matchingText === "string"
      ? source.matchingText
      : normaliseForMatching(source.text);

  if (matchingText.length !== source.text.length) {
    throw new Error("Matching text must preserve source length.");
  }

  const found = [];

  for (const feature of FEATURE_LEXICON) {
    for (const alias of feature.aliases) {
      const normalizedAlias = normaliseForMatching(alias);

      const positions = findAliasPositions(
        matchingText,
        normalizedAlias
      );

      for (const position of positions) {
        found.push({
          featureId: feature.id,
          canonical: feature.canonical,
          alias,
          start: position.start,
          end: position.end,
        });
      }
    }
  }

  // Prefer longer phrases when aliases overlap.
  // Example: "Google login" takes priority over "login".
  found.sort((a, b) =>
    (b.end - b.start) - (a.end - a.start) ||
    a.start - b.start ||
    a.featureId.localeCompare(b.featureId)
  );

  const selected = [];

  for (const match of found) {
    const overlaps = selected.some(
      (previous) =>
        match.start < previous.end &&
        match.end > previous.start
    );

    if (!overlaps) {
      selected.push(match);
    }
  }

  selected.sort((a, b) =>
    a.start - b.start ||
    a.end - b.end
  );

  return selected.map((match, index) => ({
    candidateId:
      `cand-feature-${stableHash(source.sourceId)}-${match.featureId}-${match.start}-${index}`,
    fieldId: "features",
    proposedValue: match.canonical,
    kind: "concrete",
    sourceId: source.sourceId,
    quote: source.text.slice(match.start, match.end),
    start: match.start,
    end: match.end,
    detectorId: "feature-detector",
    origin: "rules",
  }));
}