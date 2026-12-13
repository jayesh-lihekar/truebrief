import { VAGUE_TERMS } from "../data/vagueWords.js";
import { findWhitespaceFlexibleTermPositions, normaliseForMatching } from "../normalise.js";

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
  const positions = findWhitespaceFlexibleTermPositions(text, term);

  return positions.filter(({ start, end }) => {
    const before = start > 0 ? text[start - 1] : "";
    const after = end < text.length ? text[end] : "";

    return !isWordCharacter(before) && !isWordCharacter(after);
  });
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
const COUNT = "(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|couple of|few|\\d{1,2})";
const UNIT = "(?:days?|weeks?|months?)";
const RELATIVE_DEADLINE_REGEX = new RegExp(
  `\\b(?:(?:in|within|next)\\s+(?:the\\s+)?(?:next\\s+)?${COUNT}\\s+${UNIT}|${COUNT}\\s+${UNIT}\\s+(?:from\\s+now|time))\\b`,
  "gi"
);

const MONTH =
  "(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)";
// Time frames that name a period but no exact day. They stay Unclear and the
// follow-up question asks for the exact date.
const PERIOD_DEADLINE_REGEXES = [
  // "next Friday", "next weekend"
  /\bnext\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend)\b/gi,
  // "by March 2027", "end of January", "mid January", "before June"
  new RegExp(
    `\\b(?:by|before|until|till|in|during|(?:the\\s+)?(?:end|start|beginning|middle)\\s+of|mid|early|late)\\s+(?:${MONTH})\\b(?:\\s+\\d{4})?(?!\\s*\\d{1,2}\\b)`,
    "gi"
  ),
  // "end of Q1 2027", "by Q3", "in the first quarter"
  /\b(?:(?:by|before|in|during)\s+(?:the\s+)?(?:end\s+of\s+)?|(?:the\s+)?end\s+of\s+)(?:q[1-4]|(?:first|second|third|fourth|last)\s+quarter)\b(?:\s+(?:of\s+)?\d{4})?/gi,
  // Hinglish: "1 month me", "2 hafte mein"
  /\b(?:\d{1,2}|ek|do|teen)\s+(?:days?|din|weeks?|hafte|months?|mahine)\s+(?:me|mein|main)\b/gi,
  // "before Diwali", "by Christmas"
  /\b(?:by|before|until|till)\s+(?:diwali|christmas|holi|eid|new\s+year|navratri|ganesh\s+chaturthi|pongal|onam)\b/gi,
];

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

  // A time frame with no fixed date: "in two weeks", "within 10 days",
  // "3 weeks from now". The start date is unknown, so it stays Unclear and
  // the follow-up asks for the exact date. "3 months of support" is not
  // matched: a timing word must come first or "from now"/"time" after.
  RELATIVE_DEADLINE_REGEX.lastIndex = 0;
  for (const match of matchingText.matchAll(RELATIVE_DEADLINE_REGEX)) {
    const phrase = match[0].trim();
    const start = match.index + match[0].indexOf(phrase);
    found.push({
      fieldId: "deadline",
      term: source.text.slice(start, start + phrase.length).toLowerCase(),
      kind: "vague",
      start,
      end: start + phrase.length,
    });
  }

  for (const regex of PERIOD_DEADLINE_REGEXES) {
    regex.lastIndex = 0;
    for (const match of matchingText.matchAll(regex)) {
      found.push({
        fieldId: "deadline",
        term: source.text.slice(match.index, match.index + match[0].length).toLowerCase(),
        kind: "vague",
        start: match.index,
        end: match.index + match[0].length,
      });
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