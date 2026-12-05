import {
  MAX_INPUT_CHARS,
  SOURCE_TYPES,
} from "../shared/constants.js";

/**
 * Convert text into a matching representation without
 * changing its UTF-16 length or character positions.
 *
 * Supported transformations:
 * - ASCII uppercase to lowercase
 * - Curly single quotes to straight apostrophes
 * - Curly double quotes to straight double quotes
 * - Non-breaking spaces to ordinary spaces
 *
 * Whitespace is NOT collapsed.
 * Original source text is never modified.
 */
export function normaliseForMatching(text) {
  if (typeof text !== "string") {
    throw new TypeError("Text must be a string.");
  }

  const output = [];

  // Iterate by UTF-16 code unit because JavaScript string
  // indexes and String.prototype.slice use UTF-16 offsets.
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);

    // ASCII A-Z -> a-z. This is length-preserving.
    if (code >= 65 && code <= 90) {
      output.push(String.fromCharCode(code + 32));
      continue;
    }

    // Curly apostrophes.
    if (code === 0x2018 || code === 0x2019) {
      output.push("'");
      continue;
    }

    // Curly double quotes.
    if (code === 0x201C || code === 0x201D) {
      output.push('"');
      continue;
    }

    // Non-breaking spaces.
    if (code === 0x00A0 || code === 0x202F) {
      output.push(" ");
      continue;
    }

    output.push(text[index]);
  }

  return output.join("");
}

/**
 * Normalise one text value.
 * Returns the original text and a same-length matching view.
 */
export function normaliseText(text) {
  if (typeof text !== "string") {
    throw new TypeError("Input text must be a string.");
  }

  if (text.length === 0 || text.trim().length === 0) {
    throw new Error("Input text cannot be empty.");
  }

  if (text.length > MAX_INPUT_CHARS) {
    throw new RangeError(
      `Input exceeds the ${MAX_INPUT_CHARS} character limit.`
    );
  }

  const matchingText = normaliseForMatching(text);

  if (matchingText.length !== text.length) {
    throw new Error("Normalisation changed the source text length.");
  }

  return {
    originalText: text,
    matchingText,
    length: text.length,
  };
}

/**
 * Normalise one source segment.
 *
 * All offsets remain relative to that source's original text.
 */
export function normaliseSource(source) {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new TypeError("Source must be an object.");
  }

  const {
    sourceId,
    sourceType,
    sequence,
    text,
    acceptedForAnalysis = true,
  } = source;

  if (typeof sourceId !== "string" || !sourceId.trim()) {
    throw new Error("Source must have a valid sourceId.");
  }

  if (!SOURCE_TYPES.includes(sourceType)) {
    throw new Error("sourceType must be original or reply.");
  }

  if (!Number.isInteger(sequence) || sequence < 0) {
    throw new Error("Source sequence must be a non-negative integer.");
  }

  if (typeof acceptedForAnalysis !== "boolean") {
    throw new TypeError("acceptedForAnalysis must be a boolean.");
  }

  const normalised = normaliseText(text);

  return {
    sourceId,
    sourceType,
    sequence,
    text: normalised.originalText,
    acceptedForAnalysis,
    matchingText: normalised.matchingText,
    length: normalised.length,
  };
}

/**
 * Normalise the source collection for one analysis.
 *
 * The collection must contain exactly one accepted original
 * request. Replies remain separate source segments.
 */
export function normaliseSources(sources) {
  if (!Array.isArray(sources) || sources.length === 0) {
    throw new Error("At least one source segment is required.");
  }

  const normalisedSources = sources.map(normaliseSource);

  const sourceIds = normalisedSources.map((source) => source.sourceId);
  const uniqueSourceIds = new Set(sourceIds);

  if (uniqueSourceIds.size !== sourceIds.length) {
    throw new Error("Source IDs must be unique.");
  }

  const acceptedOriginals = normalisedSources.filter(
    (source) =>
      source.sourceType === "original" &&
      source.acceptedForAnalysis
  );

  if (acceptedOriginals.length !== 1) {
    throw new Error(
      "Exactly one accepted original request is required."
    );
  }

  return normalisedSources;
}

/**
 * Find every matching occurrence of a quote in a source.
 *
 * Matching uses the same-length comparison representation.
 * Returned quote text always comes from the original source.
 *
 * Multiple matches are returned rather than silently selecting
 * the first occurrence.
 */
export function findQuoteMatches(source, quote) {
  if (!source || typeof source.text !== "string") {
    throw new TypeError("A valid source object is required.");
  }

  if (typeof quote !== "string" || quote.length === 0) {
    throw new Error("Quote cannot be empty.");
  }

  const sourceMatchingText =
    typeof source.matchingText === "string"
      ? source.matchingText
      : normaliseForMatching(source.text);

  if (sourceMatchingText.length !== source.text.length) {
    throw new Error("Source matching text has invalid offsets.");
  }

  const normalisedQuote = normaliseForMatching(quote);

  if (normalisedQuote.length === 0) {
    return [];
  }

  const matches = [];
  let searchFrom = 0;

  while (searchFrom <= sourceMatchingText.length) {
    const start = sourceMatchingText.indexOf(
      normalisedQuote,
      searchFrom
    );

    if (start === -1) {
      break;
    }

    const end = start + normalisedQuote.length;

    matches.push({
      sourceId: source.sourceId ?? null,
      quote: source.text.slice(start, end),
      start,
      end,
    });

    // Move one code unit forward to retain overlapping matches.
    searchFrom = start + 1;
  }

  return matches;
}

/**
 * Get an exact substring from the original source.
 *
 * start is inclusive; end is exclusive.
 */
export function getSourceQuote(source, start, end) {
  if (!source || typeof source.text !== "string") {
    throw new TypeError("A valid source object is required.");
  }

  if (!Number.isInteger(start) || !Number.isInteger(end)) {
    throw new TypeError("Start and end must be integer offsets.");
  }

  if (start < 0 || end <= start || end > source.text.length) {
    throw new RangeError("Invalid source character positions.");
  }

  return source.text.slice(start, end);
}