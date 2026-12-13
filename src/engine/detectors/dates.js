import { normaliseForMatching } from "../normalise.js";

const MONTH_PATTERN =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|" +
  "may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|" +
  "sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

const MONTH_NUMBERS = Object.freeze({
  jan: 1, feb: 2, mar: 3, apr: 4,
  may: 5, jun: 6, jul: 7, aug: 8,
  sep: 9, oct: 10, nov: 11, dec: 12,
});

const DEADLINE_CONTEXT =
  /\b(?:deadline|due(?:\s+date)?|deliver(?:y|ed)?|finish(?:ed)?|complete(?:d|ion)?|launch|go\s+live|publish|ship|target(?:\s+date)?|by|before|no\s+later\s+than)\b/i;

function toIsoDate(day, month, year) {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);

  if (
    !Number.isInteger(d) ||
    !Number.isInteger(m) ||
    !Number.isInteger(y) ||
    y < 1000 || y > 9999 ||
    m < 1 || m > 12 ||
    d < 1 || d > 31
  ) {
    return null;
  }

  const date = new Date(Date.UTC(y, m - 1, d));

  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }

  return [
    String(y).padStart(4, "0"),
    String(m).padStart(2, "0"),
    String(d).padStart(2, "0"),
  ].join("-");
}

function getMonthNumber(monthName) {
  return MONTH_NUMBERS[monthName.slice(0, 3).toLowerCase()] ?? null;
}

function getSentenceBounds(text, start, end) {
  function isBlankLineAt(newlineIndex) {
    let previous = newlineIndex - 1;

    while (
      previous >= 0 &&
      /[ \t\r]/.test(text[previous])
    ) {
      previous -= 1;
    }

    if (previous >= 0 && text[previous] === "\n") {
      return true;
    }

    let next = newlineIndex + 1;

    while (
      next < text.length &&
      /[ \t\r]/.test(text[next])
    ) {
      next += 1;
    }

    return next < text.length && text[next] === "\n";
  }

  let left = start;
  let right = end;

  while (left > 0) {
    const character = text[left - 1];

    if (/[.!?]/.test(character)) break;

    if (
      character === "\n" &&
      isBlankLineAt(left - 1)
    ) {
      break;
    }

    left -= 1;
  }

  while (right < text.length) {
    const character = text[right];

    if (/[.!?]/.test(character)) break;

    if (
      character === "\n" &&
      isBlankLineAt(right)
    ) {
      break;
    }

    right += 1;
  }

  return { left, right };
}

// A date in a sentence about the client sending material ("I will send the
// logo and photos by 20 January") is when content arrives, not the project
// deadline. Words for finishing the project keep a date as the deadline.
const CONTENT_HANDOVER_CONTEXT =
  /\b(?:send|sending|sent|provide|providing|share|sharing|hand\s+over|upload|supply|give\s+you)\b[^.!?\n]*\b(?:logo|logos|photos?|images?|pictures?|text|texts|content|copy|assets?|materials?|files?|videos?|footage|documents?)\b|\b(?:logo|logos|photos?|images?|pictures?|text|texts|content|copy|assets?|materials?|files?|footage|documents?)\b[^.!?\n]*\b(?:will\s+be\s+(?:sent|provided|shared|ready)|arrive)\b/i;
const PROJECT_FINISH_CONTEXT =
  /\b(?:deadline|launch|go(?:es)?\s+live|live|done|ready\s+to\s+launch|finish(?:ed)?|complete(?:d|ion)?|deliver\s+the\s+(?:website|project|app|site)|project\s+(?:due|end))\b/i;

function isContentHandoverDate(text, start, end) {
  const bounds = getSentenceBounds(text, start, end);
  const sentence = text.slice(bounds.left, bounds.right);
  return CONTENT_HANDOVER_CONTEXT.test(sentence) && !PROJECT_FINISH_CONTEXT.test(sentence);
}

function hasDeadlineContext(text, start, end) {
  const bounds = getSentenceBounds(text, start, end);
  return DEADLINE_CONTEXT.test(text.slice(bounds.left, bounds.right));
}

function stableHash(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

function collectDateMatches(text) {
  const found = [];

  function collect(regex, getDateValue, options = {}) {
    for (const match of text.matchAll(regex)) {
      const start = match.index;
      const end = start + match[0].length;
      const isoDate = getDateValue(match);

      if (!isoDate) continue;
      if (!hasDeadlineContext(text, start, end)) continue;

      found.push({ start, end, isoDate, ...options });
    }
  }

  // ISO: YYYY-MM-DD
  collect(
    /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g,
    (match) => toIsoDate(match[3], match[2], match[1])
  );

  // Numeric dates: infer order only when unambiguous.
  const numericDateRegex = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/g;

  for (const match of text.matchAll(numericDateRegex)) {
    const start = match.index;
    const end = start + match[0].length;

    if (!hasDeadlineContext(text, start, end)) continue;

    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = Number(match[3]);

    if (
      first < 1 || first > 31 ||
      second < 1 || second > 31 ||
      year < 1000 || year > 9999
    ) {
      continue;
    }

    let day;
    let month;

    if (first > 12 && second <= 12) {
      // Day-first: 18/12/2026
      day = first;
      month = second;
    } else if (first <= 12 && second > 12) {
      // Month-first: 04/13/2026
      month = first;
      day = second;
    } else if (first === second && first <= 12) {
      // Both interpretations produce the same date.
      day = first;
      month = second;
    } else if (first <= 12 && second <= 12) {
      // Both interpretations are valid. Preserve ambiguity.
      const dayFirstDate = toIsoDate(first, second, year);
      const monthFirstDate = toIsoDate(second, first, year);

      if (!dayFirstDate || !monthFirstDate) continue;

      found.push({
        start,
        end,
        isoDate: match[0],
        kind: "vague",
      });

      continue;
    } else {
      continue;
    }

    const isoDate = toIsoDate(day, month, year);

    if (isoDate) {
      found.push({
        start,
        end,
        isoDate,
        kind: match.kind ?? "concrete",
      });
    }
  }
  // Day Month Year
  const dayFirstRegex = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_PATTERN})\\s+(\\d{4})\\b`,
    "g"
  );

  collect(dayFirstRegex, (match) =>
    toIsoDate(match[1], getMonthNumber(match[2]), match[3])
  );

  // Month Day, Year
  const monthFirstRegex = new RegExp(
    `\\b(${MONTH_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`,
    "g"
  );

  collect(monthFirstRegex, (match) =>
    toIsoDate(match[2], getMonthNumber(match[1]), match[3])
  );
  // Yearless month-name dates.
  // Preserve the exact wording. Never invent a year.
  const dayFirstYearlessRegex = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_PATTERN})\\b(?!\\s+\\d{4})`,
    "g"
  );

  collect(
    dayFirstYearlessRegex,
    (match) => match[0],
    { preserveOriginal: true }
  );

  const monthFirstYearlessRegex = new RegExp(
    `\\b(${MONTH_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*,?\\s+\\d{4})`,
    "g"
  );

  collect(
    monthFirstYearlessRegex,
    (match) => match[0],
    { preserveOriginal: true }
  );


  found.sort((a, b) =>
    a.start - b.start ||
    (b.end - b.start) - (a.end - a.start)
  );

  const selected = [];

  for (const match of found) {
    const overlaps = selected.some(
      (previous) =>
        match.start < previous.end &&
        match.end > previous.start
    );

    if (!overlaps) selected.push(match);
  }

  return selected.sort((a, b) => a.start - b.start);
}

export function detectDateCandidates(source) {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new TypeError("A valid source object is required.");
  }

  if (typeof source.sourceId !== "string" || !source.sourceId.trim()) {
    throw new Error("Source must contain a valid sourceId.");
  }

  if (typeof source.text !== "string" || source.text.length === 0) {
    throw new Error("Source text cannot be empty.");
  }

  if (source.acceptedForAnalysis === false) return [];

  const matchingText =
    typeof source.matchingText === "string"
      ? source.matchingText
      : normaliseForMatching(source.text);

  if (matchingText.length !== source.text.length) {
    throw new Error("Matching text must preserve source length.");
  }

  const matches = collectDateMatches(matchingText).filter(
    (match) => !isContentHandoverDate(matchingText, match.start, match.end)
  );
  const sourceHash = stableHash(source.sourceId);

  return matches.map((match, index) => ({
    candidateId: `cand-date-${sourceHash}-${match.start}-${index}`,
    fieldId: "deadline",
    proposedValue: match.preserveOriginal
      ? source.text.slice(match.start, match.end)
      : match.isoDate,
    kind: match.kind ?? "concrete",
    sourceId: source.sourceId,
    quote: source.text.slice(match.start, match.end),
    start: match.start,
    end: match.end,
    detectorId: "date-detector",
    origin: "rules",
  }));
}