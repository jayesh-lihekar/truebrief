import { findWhitespaceFlexibleTermPositions, normaliseForMatching } from "../normalise.js";

const PAGE_DEFINITIONS = Object.freeze([
  { canonical: "Home page", aliases: ["homepage", "home page"] },
  {
    canonical: "About page",
    aliases: ["about us page", "about page", "our story page"],
  },
  {
    canonical: "Contact page",
    aliases: ["contact us page", "contact page"],
  },
  {
    canonical: "Services page",
    aliases: ["services page", "service page"],
  },
  {
    canonical: "Products page",
    aliases: ["products page", "product page"],
  },
  {
    canonical: "Pricing page",
    aliases: ["pricing page", "price list page"],
  },
  {
    canonical: "FAQ page",
    aliases: ["frequently asked questions page", "faq page"],
  },
  { canonical: "Blog page", aliases: ["blog page"] },
  { canonical: "Portfolio page", aliases: ["portfolio page"] },
  { canonical: "Gallery page", aliases: ["gallery page"] },
  { canonical: "Landing page", aliases: ["landing page"] },
  { canonical: "Checkout page", aliases: ["checkout page"] },
  { canonical: "Shop page", aliases: ["shop page", "store page"] },
  {
    canonical: "Careers page",
    aliases: ["careers page", "career page"],
  },
  {
    canonical: "Team page",
    aliases: ["our team page", "team page"],
  },
  {
    canonical: "Testimonials page",
    aliases: ["testimonials page", "reviews page"],
  },
  {
    canonical: "Privacy policy page",
    aliases: ["privacy policy page"],
  },
  {
    canonical: "Terms page",
    aliases: ["terms and conditions page", "terms page"],
  },
  {
    canonical: "Login page",
    aliases: ["login page", "sign in page"],
  },
  {
    canonical: "Registration page",
    aliases: ["registration page", "sign up page"],
  },
  {
    canonical: "User profile page",
    aliases: ["user profile page", "profile page"],
  },
  {
    canonical: "Admin page",
    aliases: ["admin panel page", "admin page"],
  },
  {
    canonical: "Dashboard page",
    aliases: ["dashboard page"],
  },
]);

const NUMBER_WORDS = Object.freeze({
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
});

const NUMBER_TOKEN =
  "(?:\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|" +
  "eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|" +
  "eighteen|nineteen|twenty)";

const QUALIFIER_PATTERN =
  "(?:at\\s+least|minimum(?:\\s+of)?|min\\.?|up\\s+to|" +
  "maximum(?:\\s+of)?|max\\.?|around|approximately|approx\\.?|" +
  "about|roughly)";

const PAGE_COUNT_REGEX = new RegExp(
  `(?<![a-z0-9])(${QUALIFIER_PATTERN}\\s+)?(${NUMBER_TOKEN})` +
  `(?:\\s*(to|[-–—]|or)\\s*(${NUMBER_TOKEN}))?` +
  `(?:\\s+|-\\s*)(pages?)\\b`,
  "gi"
);

const HEDGE_QUALIFIERS = new Set([
  "around",
  "approximately",
  "approx",
  "approx.",
  "about",
  "roughly",
]);

function isWordCharacter(character) {
  return Boolean(character && /[a-z0-9]/i.test(character));
}

function findAliasPositions(text, alias) {
  if (!alias) {
    return [];
  }

  const positions = findWhitespaceFlexibleTermPositions(text, alias);

  return positions.filter(({ start, end }) => {
    const before = start > 0 ? text[start - 1] : "";
    const after = end < text.length ? text[end] : "";

    const leftBoundary =
      !isWordCharacter(alias[0]) || !isWordCharacter(before);

    const rightBoundary =
      !isWordCharacter(alias[alias.length - 1]) ||
      !isWordCharacter(after);

    return leftBoundary && rightBoundary;
  });
}

function parsePageCount(value) {
  const normalized = value.toLowerCase();

  if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, normalized)) {
    return NUMBER_WORDS[normalized];
  }

  const number = Number(normalized);

  if (!Number.isInteger(number) || number < 1 || number > 999) {
    return null;
  }

  return number;
}

function findPageNameMatches(text) {
  const found = [];

  for (const definition of PAGE_DEFINITIONS) {
    for (const alias of definition.aliases) {
      const normalizedAlias = normaliseForMatching(alias);
      const positions = findAliasPositions(text, normalizedAlias);

      for (const position of positions) {
        found.push({
          start: position.start,
          end: position.end,
          proposedValue: definition.canonical,
          kind: "concrete",
        });
      }
    }
  }

  return found;
}

// Bare names allowed inside an explicit page list such as
// "Pages: home, shop, about, contact". Unknown names produce nothing.
const LIST_PAGE_NAMES = Object.freeze({
  home: "Home page",
  homepage: "Home page",
  about: "About page",
  "about us": "About page",
  contact: "Contact page",
  "contact us": "Contact page",
  services: "Services page",
  products: "Products page",
  pricing: "Pricing page",
  faq: "FAQ page",
  blog: "Blog page",
  portfolio: "Portfolio page",
  gallery: "Gallery page",
  checkout: "Checkout page",
  shop: "Shop page",
  store: "Shop page",
  careers: "Careers page",
  team: "Team page",
  testimonials: "Testimonials page",
  login: "Login page",
  dashboard: "Dashboard page",
});

const PAGE_LIST_INTRO_REGEX =
  /\bpages?\s*(?::|\s(?:include|includes|including|are|needed\s*:))\s*/g;

// "Home, Classes, About and Contact pages": a list that ends with "pages".
const PAGE_LIST_SUFFIX_REGEX = /\s+pages\b/g;
const LIST_LEAD_IN_REGEX =
  /(?:\b(?:with|need|needs|want|wants|require|requires|including|include|includes|have|has|make|build|create|add|design|and\s+the|the)|^|[.!?;:\n])\s*/g;
const UNKNOWN_NAME_STOPWORDS = new Set([
  "a", "an", "the", "some", "few", "many", "more", "other", "all", "main",
  "simple", "basic", "new", "web", "website", "landing", "static", "extra",
  "several", "multiple", "two", "three", "four", "five", "six", "ten",
]);

// Splits a list such as "home, classes, about and contact" into names with
// exact offsets. Known names map to their canonical value. An unknown
// one- or two-word name (for example "classes") is kept only when the same
// list also has a known page name, so random words never become pages.
function parsePageList(text, listStart, listText) {
  const parts = [];
  const itemRegex = /[^,&]+/g;
  for (const part of listText.matchAll(itemRegex)) {
    // A part may still hold "about and contact".
    let localOffset = 0;
    for (const piece of part[0].split(/\band\b/)) {
      const leading = piece.match(/^\s*/)[0].length;
      const name = piece.trim().replace(/\s+/g, " ");
      if (name) {
        const start = listStart + part.index + localOffset + leading;
        parts.push({ name, start, end: start + piece.trim().length });
      }
      localOffset += piece.length + 3;
    }
  }

  const known = parts.filter((part) => LIST_PAGE_NAMES[part.name]);
  if (known.length === 0) return [];

  const found = [];
  for (const part of parts) {
    let canonical = LIST_PAGE_NAMES[part.name];
    if (!canonical) {
      const words = part.name.split(" ");
      const plausible =
        words.length <= 2 &&
        words.every((word) => /^[a-z][a-z-]{1,20}$/.test(word)) &&
        !words.some((word) => UNKNOWN_NAME_STOPWORDS.has(word));
      if (!plausible) continue;
      canonical = `${words.map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")} page`;
    }
    if (text.slice(part.start, part.end) !== text.slice(part.start, part.end).trim()) continue;
    found.push({ start: part.start, end: part.end, proposedValue: canonical, kind: "concrete" });
  }
  return found;
}

// Any capitalised "<Name> page", for example "a Menu page" or "a Classes
// page", so pages outside the fixed list are still found. Words that only
// describe a page ("This page", "One page") are skipped. Runs on the
// original text because capitals are needed; offsets are the same.
// One word only: "Include Home page" must give "Home page".
const NAMED_PAGE_REGEX = /\b([A-Z][A-Za-z&'’-]*)\s+page\b/g;
const NAMED_PAGE_STOPWORDS = new Set([
  ...UNKNOWN_NAME_STOPWORDS,
  "this", "that", "each", "every", "one", "our", "my", "your", "their", "its",
  "single", "first", "last", "next", "same", "any", "i", "we", "please",
]);

function findNamedPageMatches(originalText) {
  const found = [];
  for (const match of originalText.matchAll(NAMED_PAGE_REGEX)) {
    const name = match[1];
    const words = name.toLowerCase().split(/\s+/);
    if (words.some((word) => NAMED_PAGE_STOPWORDS.has(word))) continue;
    found.push({
      start: match.index,
      end: match.index + match[0].length,
      proposedValue: `${name} page`,
      kind: "concrete",
    });
  }
  return found;
}

function findPageListMatches(text) {
  const found = [];

  for (const intro of text.matchAll(PAGE_LIST_INTRO_REGEX)) {
    const listStart = intro.index + intro[0].length;
    const rest = text.slice(listStart);
    const stop = rest.search(/[.!?;\n]/);
    const list = stop === -1 ? rest : rest.slice(0, stop);
    found.push(...parsePageList(text, listStart, list));
  }

  for (const suffix of text.matchAll(PAGE_LIST_SUFFIX_REGEX)) {
    const before = text.slice(0, suffix.index);
    let listStart = 0;
    for (const lead of before.matchAll(LIST_LEAD_IN_REGEX)) {
      listStart = lead.index + lead[0].length;
    }
    const list = before.slice(listStart);
    if (!/[,&]|\band\b/.test(list)) continue;
    found.push(...parsePageList(text, listStart, list));
  }

  return found;
}

function findPageCountMatches(text) {
  const found = [];

  for (const match of text.matchAll(PAGE_COUNT_REGEX)) {
    const start = match.index;
    const end = start + match[0].length;

    const firstCount = parsePageCount(match[2]);
    const secondCount = match[4]
      ? parsePageCount(match[4])
      : null;

    if (firstCount === null) continue;

    if (match[4] && secondCount === null) continue;

    if (
      secondCount !== null &&
      secondCount < firstCount
    ) {
      continue;
    }

    const qualifier = (match[1] ?? "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();

    const connector = (match[3] ?? "").toLowerCase();

    let countValue;
    let kind = "concrete";

    if (secondCount !== null) {
      if (connector === "or") {
        countValue = `${firstCount} or ${secondCount}`;
        kind = "hedge";
      } else {
        // Preserve the full stated range. Never choose one endpoint.
        countValue = `${firstCount}–${secondCount}`;
      }
    } else {
      countValue = String(firstCount);
    }

    const pageLabel =
      secondCount === null && firstCount === 1
        ? "page"
        : "pages";

    if (HEDGE_QUALIFIERS.has(qualifier)) {
      kind = "hedge";
    }

    const proposedValue =
      `${qualifier ? `${qualifier} ` : ""}${countValue} ${pageLabel}`;

    found.push({
      start,
      end,
      proposedValue,
      kind,
    });
  }

  return found;
}

function stableHash(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

export function detectPageCandidates(source) {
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

  const found = [
    ...findPageNameMatches(matchingText),
    ...findPageListMatches(matchingText),
    ...findPageCountMatches(matchingText),
    // Last, so a known name wins when both cover the same words.
    ...findNamedPageMatches(source.text),
  ];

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

  selected.sort((a, b) => a.start - b.start);

  const sourceHash = stableHash(source.sourceId);

  return selected.map((match, index) => ({
    candidateId: `cand-page-${sourceHash}-${match.start}-${index}`,
    fieldId: "pagesAndScope",
    proposedValue: match.proposedValue,
    kind: match.kind,
    sourceId: source.sourceId,
    quote: source.text.slice(match.start, match.end),
    start: match.start,
    end: match.end,
    detectorId: "page-scope-detector",
    origin: "rules",
  }));
}