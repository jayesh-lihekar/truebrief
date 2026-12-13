import { normaliseForMatching } from "../normalise.js";

const AMOUNT_REGEX =
  /(?<![\w.])(?:(\u00C3\u0192\u00C2\u00A2\u00C3\u00A2\u00E2\u201A\u00AC\u00C5\u00A1\u00C3\u201A\u00C2\u00B9|\u00C3\u00E2\u20AC\u0161\u00C3\u201A\u00C2\u00A3|\u00C3\u0192\u00C2\u00A2\u00C3\u00A2\u00E2\u201A\u00AC\u00C5\u00A1\u00C3\u201A\u00C2\u00AC|\u20B9|\u00E2\u201A\u00B9|\u00E3\u00A2\u00E2\u20AC\u0161\u00E2\u00B9|Rs\.?|INR|USD|\$|GBP|\u00A3|\u00C2\u00A3|\u00E2\u00A3|EUR|\u20AC|\u00E2\u201A\u00AC|\u00E3\u00A2\u00E2\u20AC\u0161\u00E2\u00AC)\s*)?((?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?)(?:\s*(k|thousand|lakh|lakhs|lac|lacs|crore|crores|cr|million|mn))?(?:\s*(INR|USD|GBP|EUR|rupees?))?(?![\w%])/gi;

const LEGACY_RUPEE_TOKEN =
  "\u00C3\u0192\u00C2\u00A2\u00C3\u00A2\u00E2\u201A\u00AC\u00C5\u00A1\u00C3\u201A\u00C2\u00B9".toLowerCase();

const LEGACY_EURO_TOKEN =
  "\u00C3\u0192\u00C2\u00A2\u00C3\u00A2\u00E2\u201A\u00AC\u00C5\u00A1\u00C3\u201A\u00C2\u00AC".toLowerCase();

const LEGACY_POUND_TOKEN =
  "\u00C3\u0192\u00E2\u20AC\u0161\u00C3\u201A\u00C2\u00A3".toLowerCase();


const RANGE_CURRENCY_PREFIX_SOURCE =
  "(?:\\u20B9|\\u00E2\\u201A\\u00B9|Rs\\.?|INR|USD|\\$|GBP|\\u00A3|\\u00C2\\u00A3|EUR|\\u20AC|\\u00E2\\u201A\\u00AC)";

const RANGE_CURRENCY_SUFFIX_SOURCE =
  "(?:INR|USD|GBP|EUR|rupees?)";

const RANGE_NUMBER_SOURCE =
  "(?:\\d{1,3}(?:,\\d{2,3})+|\\d+)(?:\\.\\d+)?";

const RANGE_MULTIPLIER_SOURCE =
  "(?:k|thousand|lakh|lakhs|lac|lacs|crore|crores|cr|million|mn)";

// Matches complete monetary ranges such as:
// INR 5,000-8,000
// Ã¢â€šÂ¹5,000 - Ã¢â€šÂ¹8,000
// 5000 to 8000 rupees
// 5-8k
// 1.5-2 lakh
const MONEY_RANGE_REGEX = new RegExp(
  `(?<![\\w.])(?:(?<prefix1>${RANGE_CURRENCY_PREFIX_SOURCE})\\s*)?` +
  `(?<number1>${RANGE_NUMBER_SOURCE})` +
  `(?:\\s*(?<multiplier1>${RANGE_MULTIPLIER_SOURCE}))?` +
  `(?:\\s*(?<suffix1>${RANGE_CURRENCY_SUFFIX_SOURCE}))?` +
  `\\s*(?:to|[-Ã¢â‚¬â€œÃ¢â‚¬â€])\\s*` +
  `(?:(?<prefix2>${RANGE_CURRENCY_PREFIX_SOURCE})\\s*)?` +
  `(?<number2>${RANGE_NUMBER_SOURCE})` +
  `(?:\\s*(?<multiplier2>${RANGE_MULTIPLIER_SOURCE}))?` +
  `(?:\\s*(?<suffix2>${RANGE_CURRENCY_SUFFIX_SOURCE}))?` +
  `(?![\\w%])`,
  "gi"
);


const BUDGET_CONTEXT =
  /\b(?:budget|cost|price|spend(?:ing)?|investment|quotation|quote|fee|fees|amount|afford(?:able)?|financial\s+limit|allocation|allocated|maximum\s+spend|project\s+cost)\b/i;

const MULTIPLIERS = Object.freeze({
  k: 1000,
  thousand: 1000,
  lakh: 100000,
  lakhs: 100000,
  lac: 100000,
  lacs: 100000,
  crore: 10000000,
  crores: 10000000,
  cr: 10000000,
  million: 1000000,
  mn: 1000000,
});

/**
 * Maps an explicit currency token to a currency code.
 * No currency is inferred when the input does not specify one.
 */
function getCurrencyCode(prefix, suffix) {
  const token = String(prefix || suffix || "").toLowerCase();

  const rupeeTokens = new Set([
    "\u20B9",
    "\u00E2\u201A\u00B9",
    "\u00E3\u00A2\u00E2\u20AC\u0161\u00E2\u00B9",
    "inr",
    LEGACY_RUPEE_TOKEN,
  ]);

  if (
    rupeeTokens.has(token) ||
    token.startsWith("rs") ||
    token.startsWith("rupee")
  ) {
    return "INR";
  }

  if (token === "$" || token === "usd") {
    return "USD";
  }

  const poundTokens = new Set([
    "\u00A3",
    "\u00E2\u00A3",
    "\u00C2\u00A3",
    "gbp",
    LEGACY_POUND_TOKEN,
  ]);

  if (poundTokens.has(token)) {
    return "GBP";
  }

  const euroTokens = new Set([
    "\u20AC",
    "\u00E2\u201A\u00AC",
    "\u00E3\u00A2\u00E2\u20AC\u0161\u00E2\u00AC",
    "eur",
    LEGACY_EURO_TOKEN,
  ]);

  if (euroTokens.has(token)) {
    return "EUR";
  }

  return null;
}
function formatAmount(value) {
  if (!Number.isFinite(value)) return null;

  const rounded = Math.round(value * 100) / 100;

  return String(rounded);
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

    if (/[.!?;]/.test(character)) break;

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

    if (/[.!?;]/.test(character)) break;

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

function hasBudgetContext(text, start, end) {
  const bounds = getSentenceBounds(text, start, end);


  const context = text.slice(bounds.left, bounds.right);

  return BUDGET_CONTEXT.test(context);
}

/**
 * Reject numbers that are clearly dates or non-money quantities.
 */
function isNonMoneyNumber(text, start, end) {
  const before = text.slice(0, start);
  const after = text.slice(end);

  // Avoid extracting individual parts of numeric dates.
  if (
    /[0-9]\s*[/-]\s*$/.test(before) ||
    /^\s*[/-]\s*\d/.test(after)
  ) {
    return true;
  }

  // Avoid percentages, page counts, durations, etc.
  if (
    /^\s*(?:[-ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“]\s*)?(?:%|percent\b|pages?\b|screens?\b|features?\b|sections?\b|hours?\b|hrs?\b|days?\b|weeks?\b|months?\b|years?\b|users?\b|products?\b|items?\b|visitors?\b)/i.test(
      after
    )
  ) {
    return true;
  }

  return false;
}

function isCalendarDatePart(text, start, end) {
  const months =
    "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|" +
    "may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|" +
    "sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

  const before = text.slice(Math.max(0, start - 40), start);
  const after = text.slice(end, Math.min(text.length, end + 40));

  const dayBeforeMonthYear = new RegExp(
    `^\\s+${months}\\.?\\s+\\d{4}\\b`,
    "i"
  ).test(after);

  const monthBeforeDay = new RegExp(
    `\\b${months}\\.?\\s*$`,
    "i"
  ).test(before);

  const yearAfterMonthDay = new RegExp(
    `\\b${months}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?[,]?\\s*$`,
    "i"
  ).test(before);

  const yearAfterDayMonth = new RegExp(
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${months}\\.?\\s*$`,
    "i"
  ).test(before);

  const dayAfterMonth =
    monthBeforeDay &&
    /^\s*(?:st|nd|rd|th)?\s*,?\s*\d{4}\b/i.test(after);

  return (
    dayBeforeMonthYear ||
    yearAfterMonthDay ||
    yearAfterDayMonth ||
    dayAfterMonth
  );
}
function stableHash(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

function parseAmount(match) {
  const prefix = match[1] ?? "";
  const numericText = match[2];
  const multiplierText = (match[3] ?? "").toLowerCase();
  const suffix = match[4] ?? "";

  let amount = Number(numericText.replace(/,/g, ""));

  if (!Number.isFinite(amount)) return null;

  if (multiplierText) {
    amount *= MULTIPLIERS[multiplierText];
  }

  const normalizedAmount = formatAmount(amount);

  if (normalizedAmount === null) return null;

  // Lakh and crore are Indian units, so they mean rupees.
  const currencyCode =
    getCurrencyCode(prefix, suffix) ??
    (/^(?:lakhs?|lacs?|crores?|cr)$/i.test(multiplierText) ? "INR" : null);

  return {
    amount: normalizedAmount,
    currencyCode,
    explicitCurrency: Boolean(prefix || suffix),
  };
}

function parseRangeEndpoint(numberText, multiplierText) {
  let amount = Number(String(numberText).replace(/,/g, ""));

  if (!Number.isFinite(amount)) return null;

  const multiplier = String(multiplierText ?? "").toLowerCase();

  if (multiplier) {
    amount *= MULTIPLIERS[multiplier];
  }

  return formatAmount(amount);
}

const EXPLICIT_CURRENCY_BEFORE_RANGE =
  /(?:\b(?:INR|USD|GBP|EUR|Rs\.?)|[$\u00A3\u20AC\u20B9]|\u00C2\u00A3|\u00E2\u201A\u00B9|\u00E2\u201A\u00AC)\s*(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?(?:\s*(?:k|thousand|lakh|lakhs|lac|lacs|crore|crores|cr|million|mn))?\s*[-â€“â€”]\s*$/i;
function collectMoneyMatches(text) {
  const ranges = [];

  // First detect complete monetary ranges.
  for (const match of text.matchAll(MONEY_RANGE_REGEX)) {
    const { groups } = match;
    const start = match.index;
    const end = start + match[0].length;

    // A trailing numeric separator indicates a possible date fragment,
    // such as the first part of 2026-12-08.
    if (/^\s*[-/]\s*\d/.test(text.slice(end))) {
      continue;
    }

    if (
      isNonMoneyNumber(text, start, end) ||
      isCalendarDatePart(text, start, end)
    ) {
      continue;
    }

    const firstMultiplier =
      groups.multiplier1 || groups.multiplier2 || "";

    const secondMultiplier = groups.multiplier2 || "";

    const firstAmount = parseRangeEndpoint(
      groups.number1,
      firstMultiplier
    );

    const secondAmount = parseRangeEndpoint(
      groups.number2,
      secondMultiplier
    );

    if (firstAmount === null || secondAmount === null) {
      continue;
    }

    const firstCurrency = getCurrencyCode(
      groups.prefix1,
      groups.suffix1
    );

    const secondCurrency = getCurrencyCode(
      groups.prefix2,
      groups.suffix2
    );

    const firstPrefixCurrency = getCurrencyCode(groups.prefix1, "");
    const firstSuffixCurrency = getCurrencyCode("", groups.suffix1);
    const secondPrefixCurrency = getCurrencyCode(groups.prefix2, "");
    const secondSuffixCurrency = getCurrencyCode("", groups.suffix2);

    // Do not combine explicitly incompatible currencies.
    if (
      (firstPrefixCurrency && firstSuffixCurrency &&
        firstPrefixCurrency !== firstSuffixCurrency) ||
      (secondPrefixCurrency && secondSuffixCurrency &&
        secondPrefixCurrency !== secondSuffixCurrency) ||
      (firstCurrency && secondCurrency &&
        firstCurrency !== secondCurrency)
    ) {
      continue;
    }

    const explicitCurrency = Boolean(
      groups.prefix1 ||
      groups.suffix1 ||
      groups.prefix2 ||
      groups.suffix2
    );

    // Plain numeric ranges still require explicit budget context.
    if (
      !explicitCurrency &&
      !hasBudgetContext(text, start, end)
    ) {
      continue;
    }

    ranges.push({
      start,
      end,
      amount: `${firstAmount}\u2013${secondAmount}`,
      currencyCode: firstCurrency || secondCurrency,
    });
  }

  const found = [...ranges];

  // Then detect ordinary single amounts.
  // Any single amount overlapping a complete range is discarded.
  for (const match of text.matchAll(AMOUNT_REGEX)) {
    const start = match.index;
    const end = start + match[0].length;

    const overlapsRange = ranges.some(
      (range) =>
        start < range.end &&
        end > range.start
    );

    if (overlapsRange) {
      continue;
    }

    const previousCurrencyRange = EXPLICIT_CURRENCY_BEFORE_RANGE.test(
      text.slice(Math.max(0, start - 80), start)
    );

    if (
      (isNonMoneyNumber(text, start, end) && !previousCurrencyRange) ||
      isCalendarDatePart(text, start, end)
    ) {
      continue;
    }

    const parsed = parseAmount(match);

    if (!parsed) continue;

    if (
      !parsed.explicitCurrency &&
      !hasBudgetContext(text, start, end)
    ) {
      continue;
    }

    found.push({
      start,
      end,
      amount: parsed.amount,
      currencyCode: parsed.currencyCode,
    });
  }

  // Keep the longest matching extraction and avoid duplicate overlaps.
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

    if (!overlaps) {
      selected.push(match);
    }
  }

  return selected.sort((a, b) => a.start - b.start);
}

/**
 * Detects monetary amounts in a source.
 *
 * Output contains candidates only.
 * Final classification and conflict decisions belong
 * to the verifier and classification engine.
 */
const APPROXIMATE_BEFORE_REGEX =
  /\b(?:around|approx(?:\.|imately)?|about|roughly|nearly|almost|circa|more or less|somewhere around|ballpark(?: of)?|estimated(?: at)?)\s*(?:of\s+)?$|~\s*$/i;
const APPROXIMATE_AFTER_REGEX = /^(?:\s*(?:or so|-ish|ish|approx(?:\.|imately)?|more or less)\b)/i;

const RATE_AFTER_REGEX =
  /^\s*(?:per|\/|an?)\s*(?:word|hour|hr|page|post|minute|min|video|article|blog|reel|day|image|design|screen)\b/i;
const PART_PAYMENT_BEFORE_REGEX =
  /\b(?:advance|deposit|upfront|up-front|token amount|booking amount|installments?|instalments?)\b[^.!?\n]{0,15}$/i;
const PART_PAYMENT_AFTER_REGEX =
  /^\s*(?:as\s+(?:an?\s+)?)?(?:advance|deposit|upfront|up-front|token)\b/i;

export function detectMoneyCandidates(source) {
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

  const matches = collectMoneyMatches(matchingText);
  const sourceHash = stableHash(source.sourceId);

  return matches
    // An advance or deposit is part of the payment, not a second budget.
    .filter((match) => !PART_PAYMENT_BEFORE_REGEX.test(matchingText.slice(Math.max(0, match.start - 30), match.start)) &&
      !PART_PAYMENT_AFTER_REGEX.test(matchingText.slice(match.end, match.end + 25)))
    .map((match, index) => {
    // "around 50k" or "50k or so" is an estimate, not a confirmed budget.
    const before = APPROXIMATE_BEFORE_REGEX.exec(matchingText.slice(0, match.start));
    const after = APPROXIMATE_AFTER_REGEX.exec(matchingText.slice(match.end));
    // "Rs 2 per word" is a rate, not the total budget.
    const rate = RATE_AFTER_REGEX.exec(matchingText.slice(match.end));
    const isApproximate = Boolean(before || after || rate);
    const start = before ? before.index : match.start;
    const end = after
      ? match.end + after[0].length
      : rate
        ? match.end + rate[0].length
        : match.end;

    return {
      candidateId:
        `cand-money-${sourceHash}-${match.start}-${index}`,
      fieldId: "budget",
      proposedValue: match.currencyCode
        ? `${match.currencyCode} ${match.amount}`
        : match.amount,
      kind: isApproximate ? "hedge" : "concrete",
      sourceId: source.sourceId,
      quote: source.text.slice(start, end),
      start,
      end,
      detectorId: "money-detector",
      origin: "rules",
    };
  });
}