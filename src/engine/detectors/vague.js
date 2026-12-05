import { VAGUE_TERMS } from "../data/vagueWords.js";
import { normaliseForMatching } from "../normalise.js";

/**
 * Checks whether a character is part of an English word.
 */
function isWordCharacter(character) {
  return Boolean(character && /[a-z0-9]/i.test(character));
}

/**
 * Finds every whole-term occurrence in matching text.
 * Substrings inside larger words are ignored.
 */
function findTermPositions(text, term) {
  const matches = [];
  let cursor = 0;

  while (cursor < text.length) {
    const start = text.indexOf(term, cursor);

    if (start === -1) {
      break;
    }

    const end = start + term.length;

    const before = start > 0 ? text[start - 1] : "";
    const after = end < text.length ? text[end] : "";

    const leftBoundary =
      !isWordCharacter(term[0]) || !isWordCharacter(before);

    const rightBoundary =
      !isWordCharacter(term[term.length - 1]) || !isWordCharacter(after);

    if (leftBoundary && rightBoundary) {
      matches.push({ start, end });
    }

    cursor = start + 1;
  }

  return matches;
}

/**
 * Returns vague candidates for one normalized source.
 *
 * The detector does not classify requirements.
 * It only creates candidate observations with source evidence.
 */
function stableHash(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}
export function detectVagueCandidates(source) {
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

  for (const entry of VAGUE_TERMS) {
    const normalizedTerm = normaliseForMatching(entry.term);

    const positions = findTermPositions(
      matchingText,
      normalizedTerm
    );

    for (const position of positions) {
      for (const fieldId of entry.fields) {
        found.push({
          fieldId,
          term: entry.term,
          kind: entry.kind,
          start: position.start,
          end: position.end,
        });
      }
    }
  }

  // Prefer longer phrases when multiple terms overlap
  // in the same field, e.g. "as soon as possible" vs "soon".
  const grouped = new Map();

  for (const match of found) {
    if (!grouped.has(match.fieldId)) {
      grouped.set(match.fieldId, []);
    }

    grouped.get(match.fieldId).push(match);
  }

  const selected = [];

  for (const [fieldId, matches] of grouped.entries()) {
    matches.sort((a, b) =>
      a.start - b.start ||
      (b.end - b.start) - (a.end - a.start)
    );

    const accepted = [];

    for (const match of matches) {
      const overlaps = accepted.some(
        (previous) =>
          match.start < previous.end &&
          match.end > previous.start
      );

      if (!overlaps) {
        accepted.push(match);
      }
    }

    selected.push(...accepted);
  }

  selected.sort((a, b) =>
    a.start - b.start || a.fieldId.localeCompare(b.fieldId)
  );

  return selected.map((match, index) => ({
    candidateId:
      `cand-vague-${stableHash(source.sourceId)}-${match.fieldId}-${match.start}-${index}`,
    fieldId: match.fieldId,
    proposedValue: match.term,
    kind: match.kind,
    sourceId: source.sourceId,
    quote: source.text.slice(match.start, match.end),
    start: match.start,
    end: match.end,
    detectorId: "vague-detector",
    origin: "rules",
  }));
}