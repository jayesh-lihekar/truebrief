import { findWhitespaceFlexibleTermPositions, normaliseForMatching } from "../normalise.js";
import { DOMAINS, getDomain, domainForProjectType } from "../data/domains.js";

const DETECTOR_ID = "project-details-detector";

// Project types of other industries (video, design, event...) come from the
// industry profiles. Their other words are added only once the industry is
// known, by detectDomainDetailCandidates.
const DOMAIN_PROJECT_TYPE_DEFINITIONS = DOMAINS.flatMap((domain) =>
  domain.projectTypeAliases.map((entry) => ({ fieldId: "projectType", value: entry.value, aliases: entry.aliases }))
);

const ALIAS_DEFINITIONS = Object.freeze([
  ...DOMAIN_PROJECT_TYPE_DEFINITIONS,
  // Project type
  { fieldId: "projectType", value: "E-commerce website", aliases: ["e-commerce website", "ecommerce website", "e-commerce store", "ecommerce store", "online store", "online shop", "shopping website"] },
  { fieldId: "projectType", value: "Landing page", aliases: ["landing page", "one-page website", "single-page website"] },
  { fieldId: "projectType", value: "Portfolio website", aliases: ["portfolio website", "personal portfolio"] },
  { fieldId: "projectType", value: "Business website", aliases: ["business website", "corporate website", "company website"] },
  { fieldId: "projectType", value: "Restaurant website", aliases: ["restaurant website", "hotel website"] },
  { fieldId: "projectType", value: "Booking website", aliases: ["booking website", "appointment website"] },
  { fieldId: "projectType", value: "Marketplace", aliases: ["online marketplace", "marketplace website"] },
  { fieldId: "projectType", value: "Web application", aliases: ["web application", "web app"] },
  { fieldId: "projectType", value: "Mobile application", aliases: ["mobile application", "mobile app", "android application", "android app", "ios application", "ios app"] },
  { fieldId: "projectType", value: "Desktop application", aliases: ["desktop application", "desktop app"] },
  { fieldId: "projectType", value: "SaaS platform", aliases: ["saas platform", "saas application"] },
  { fieldId: "projectType", value: "Web portal", aliases: ["web portal", "customer portal", "client portal"] },
  { fieldId: "projectType", value: "Website", aliases: ["website", "web site"] },

  // Content and assets
  { fieldId: "contentAndAssets", value: "Website content", aliases: ["website content", "written content", "website copy", "product descriptions"] },
  { fieldId: "contentAndAssets", value: "Product information", aliases: ["product information", "product details", "catalog data", "product catalog"] },
  { fieldId: "contentAndAssets", value: "Brand assets", aliases: ["brand guidelines", "brand assets", "brand identity assets"] },
  { fieldId: "contentAndAssets", value: "Product photographs", aliases: ["product photographs", "product photos", "product images"] },
  { fieldId: "contentAndAssets", value: "Images", aliases: ["photographs", "photos", "images", "visual assets"] },
  { fieldId: "contentAndAssets", value: "Logo", aliases: ["company logo", "brand logo", "logo"] },
  { fieldId: "contentAndAssets", value: "Video assets", aliases: ["video assets", "videos", "promotional video"] },
  { fieldId: "contentAndAssets", value: "Illustrations", aliases: ["illustrations", "custom illustrations"] },
  { fieldId: "contentAndAssets", value: "Testimonials", aliases: ["customer testimonials", "testimonials"] },
  { fieldId: "contentAndAssets", value: "Team biographies", aliases: ["team biographies", "team bios"] },
  { fieldId: "contentAndAssets", value: "Brochure", aliases: ["company brochure", "brochure"] },

  // Specific design/layout directions. Vague adjectives are deliberately excluded.
  { fieldId: "designDirection", value: "Dark theme", aliases: ["dark theme", "dark mode"] },
  { fieldId: "designDirection", value: "Light theme", aliases: ["light theme", "light mode"] },
  { fieldId: "designDirection", value: "Two-column layout", aliases: ["two-column layout", "two column layout"] },
  { fieldId: "designDirection", value: "Three-column layout", aliases: ["three-column layout", "three column layout"] },
  { fieldId: "designDirection", value: "Grid layout", aliases: ["grid layout"] },
  { fieldId: "designDirection", value: "Card-based layout", aliases: ["card-based layout", "card based layout"] },
  { fieldId: "designDirection", value: "Sidebar layout", aliases: ["sidebar layout", "sidebar navigation"] },
  { fieldId: "designDirection", value: "Split-screen layout", aliases: ["split-screen layout", "split screen layout"] },
  { fieldId: "designDirection", value: "Mobile-first layout", aliases: ["mobile-first layout", "mobile first layout"] },
  { fieldId: "designDirection", value: "Single-page layout", aliases: ["single-page layout", "single page layout"] },

  // Technology and hosting
  { fieldId: "technologyAndHosting", value: "Next.js", aliases: ["next.js", "next js", "nextjs"] },
  { fieldId: "technologyAndHosting", value: "React Native", aliases: ["react native"] },
  { fieldId: "technologyAndHosting", value: "React", aliases: ["react.js", "react js", "react"] },
  { fieldId: "technologyAndHosting", value: "Vue.js", aliases: ["vue.js", "vue js", "vue"] },
  { fieldId: "technologyAndHosting", value: "Angular", aliases: ["angular framework", "angular"] },
  { fieldId: "technologyAndHosting", value: "WordPress", aliases: ["wordpress", "wp"] },
  { fieldId: "technologyAndHosting", value: "Shopify", aliases: ["shopify"] },
  { fieldId: "technologyAndHosting", value: "WooCommerce", aliases: ["woocommerce"] },
  { fieldId: "technologyAndHosting", value: "Webflow", aliases: ["webflow"] },
  { fieldId: "technologyAndHosting", value: "Wix", aliases: ["wix"] },
  { fieldId: "technologyAndHosting", value: "Squarespace", aliases: ["squarespace"] },
  { fieldId: "technologyAndHosting", value: "Node.js", aliases: ["node.js", "node js", "nodejs", "node"] },
  { fieldId: "technologyAndHosting", value: "Python", aliases: ["python"] },
  { fieldId: "technologyAndHosting", value: "Django", aliases: ["django"] },
  { fieldId: "technologyAndHosting", value: "Laravel", aliases: ["laravel"] },
  { fieldId: "technologyAndHosting", value: "PHP", aliases: ["php"] },
  { fieldId: "technologyAndHosting", value: "JavaScript", aliases: ["javascript"] },
  { fieldId: "technologyAndHosting", value: "TypeScript", aliases: ["typescript"] },
  { fieldId: "technologyAndHosting", value: "Firebase", aliases: ["firebase"] },
  { fieldId: "technologyAndHosting", value: "Supabase", aliases: ["supabase"] },
  { fieldId: "technologyAndHosting", value: "MongoDB", aliases: ["mongodb"] },
  { fieldId: "technologyAndHosting", value: "PostgreSQL", aliases: ["postgresql", "postgres"] },
  { fieldId: "technologyAndHosting", value: "MySQL", aliases: ["mysql"] },
  { fieldId: "technologyAndHosting", value: "AWS", aliases: ["amazon web services", "aws"] },
  { fieldId: "technologyAndHosting", value: "Microsoft Azure", aliases: ["microsoft azure", "azure"] },
  { fieldId: "technologyAndHosting", value: "Vercel", aliases: ["vercel"] },
  { fieldId: "technologyAndHosting", value: "Netlify", aliases: ["netlify"] },
  { fieldId: "technologyAndHosting", value: "Hostinger", aliases: ["hostinger"] },
  { fieldId: "technologyAndHosting", value: "Cloudflare", aliases: ["cloudflare"] },
  { fieldId: "technologyAndHosting", value: "Domain name", aliases: ["custom domain", "domain name"] },
  { fieldId: "technologyAndHosting", value: "Web hosting", aliases: ["web hosting", "hosting"] },
  { fieldId: "technologyAndHosting", value: "SSL certificate", aliases: ["ssl certificate", "ssl"] },
  { fieldId: "technologyAndHosting", value: "HTTPS", aliases: ["https"] },
  { fieldId: "technologyAndHosting", value: "Server", aliases: ["server infrastructure", "server"] },
  { fieldId: "technologyAndHosting", value: "Content delivery network", aliases: ["content delivery network", "cdn"] },
]);

const NUMBER_WORDS =
  "(?:\\d+(?:\\s*[-â€“]\\s*\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|unlimited)";

const REVISION_REGEX = new RegExp(
  `\\b(?:${NUMBER_WORDS}\\s+(?:rounds?|sets?)\\s+of\\s+revisions?|` +
  `${NUMBER_WORDS}\\s+revision\\s+rounds?|` +
  `unlimited\\s+revisions?|` +
  `revisions?\\s+(?:are|is|include|included|limited\\s+to|up\\s+to)\\s+` +
  `${NUMBER_WORDS}(?:\\s+(?:rounds?|times?))?)\\b`,
  "gi"
);

const SUPPORT_REGEX = new RegExp(
  `\\b(?:${NUMBER_WORDS}\\s+(?:days?|weeks?|months?|years?)\\s+` +
  `(?:of\\s+)?(?:post[- ]launch\\s+)?(?:support(?:\\s+and\\s+maintenance)?|maintenance|bug\\s+fixes)|` +
  `(?:support|maintenance|bug\\s+fixes)\\s+(?:for|during)\\s+` +
  `${NUMBER_WORDS}\\s*(?:days?|weeks?|months?|years?)|` +
  `(?:monthly|weekly|quarterly|annual|yearly)\\s+(?:website\\s+)?maintenance|` +
  `(?:post[- ]launch|ongoing|technical)\\s+support|` +
  `support\\s+(?:after|post)[- ]?launch|` +
  // A bare "support" is not used: "must support mobile phones" is not a support plan.
  `support\\s+and\\s+maintenance|maintenance|bug\\s+fixes)\\b`,
  "gi"
);

const DEFINITION_REGEXES = Object.freeze([
  /\b(?:definition\s+of\s+done|acceptance\s+criteria|sign(?:-|\s+)off\s+criteria)\s*(?::|is|are)?\s*[^.!?;\n]{3,180}/gi,
  /\b(?:done|complete|completed|finished|accepted|signed off)\s+(?:when|once|after)\s+[^.!?;\n]{3,180}/gi,
  /\bdone\s+means\s+[^.!?;\n]{3,180}/gi,
  /\b(?:deployed|launched)\s+live\s+and\s+approved\s+by\s+(?:us|the\s+client)\b/gi,
]);

const AUDIENCE_REGEXES = Object.freeze([
  /\b(?:target\s+audience|intended\s+audience|primary\s+audience|target\s+users?|intended\s+users?)\s*(?:(?:is|are)\s+|:\s*)[^.!?;\n]{2,100}/gi,
  /\b(?:designed\s+for|aimed\s+at|intended\s+for)\s+[^.!?;\n]{2,100}/gi,
  // "website for young professionals": only a fixed list of people nouns,
  // with at most two describing words and no possessive ("for my business").
  /(?<=\b(?:website|web\s+site|site|app|application|store|shop|platform)\s+for\s+)(?!(?:my|our|your|their|his|her|its)\b)(?:[a-z-]+\s+){0,2}(?:professionals|students|parents|families|kids|children|teenagers|seniors|customers|shoppers|travell?ers|patients|freelancers|small\s+businesses|startups)\b/gi,
]);

const COLOR_WORD =
  "(?:#[0-9a-f]{3,8}|navy|blue|red|green|black|white|beige|cream|ivory|gold|grey|gray|charcoal|teal|brown|purple|orange|yellow|pink|maroon|silver)";

const COLOR_PALETTE_REGEX = new RegExp(
  `\\b(?:` +
  `(?:colou?r\\s+(?:palette|scheme)|brand\\s+colou?rs?|palette)` +
  `\\s*(?:(?:is|are|:|of)\\s*)?${COLOR_WORD}` +
  `(?:\\s*(?:and|,|\\/|&)\\s*${COLOR_WORD})*|` +
  `${COLOR_WORD}(?:\\s*(?:and|,|\\/|&)\\s*${COLOR_WORD})*` +
  `\\s+(?:colou?r\\s+)?palette` +
  `)\\b`,
  "gi"
);

const REGEX_DEFINITIONS = Object.freeze([
  { fieldId: "revisionPolicy", regex: REVISION_REGEX },
  { fieldId: "supportAndMaintenance", regex: SUPPORT_REGEX },
  { fieldId: "definitionOfDone", regex: DEFINITION_REGEXES[0] },
  { fieldId: "definitionOfDone", regex: DEFINITION_REGEXES[1] },
  { fieldId: "definitionOfDone", regex: DEFINITION_REGEXES[2] },
  { fieldId: "definitionOfDone", regex: DEFINITION_REGEXES[3] },
  { fieldId: "targetAudience", regex: AUDIENCE_REGEXES[0] },
  { fieldId: "targetAudience", regex: AUDIENCE_REGEXES[1], audiencePhrase: true },
  { fieldId: "targetAudience", regex: AUDIENCE_REGEXES[2] },
  { fieldId: "designDirection", regex: COLOR_PALETTE_REGEX },
]);

function isWordCharacter(character) {
  return Boolean(character && /[a-z0-9]/i.test(character));
}

function findTermPositions(text, term) {
  const positions = findWhitespaceFlexibleTermPositions(text, term);

  return positions.filter(({ start, end }) => {
    const before = start > 0 ? text[start - 1] : "";
    const after = end < text.length ? text[end] : "";

    return !isWordCharacter(before) && !isWordCharacter(after);
  });
}

function stableHash(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

function getCandidateKind(quote) {
  return /\b(?:may|might|could|possibly|perhaps|maybe|considering|thinking\s+about|would\s+like)\b/i.test(
    quote
  )
    ? "hedge"
    : "concrete";
}

function isLikelyAudiencePhrase(quote) {
  const detail = quote.replace(
    /^\s*(?:designed\s+for|aimed\s+at|intended\s+for)\s+/i,
    ""
  ).trim();

  if (!detail) return false;

  return !/^(?:mobile[- ]first|mobile devices?|desktop devices?|tablet devices?|all screen sizes|speed|performance|seo|accessibility|conversion|scalability)\b/i.test(
    detail
  );
}

// Common English words that are only a technology when written with a
// capital letter ("Build it with React", not "react quickly").
const CAPITALISED_ONLY_ALIASES = new Set(["react", "angular", "node"]);

function collectAliasMatches(matchingText, originalText = matchingText, definitions = ALIAS_DEFINITIONS) {
  const found = [];

  for (const definition of definitions) {
    for (const alias of definition.aliases) {
      const normalizedAlias = normaliseForMatching(alias);
      const positions = findTermPositions(matchingText, normalizedAlias);

      for (const position of positions) {
        if (
          CAPITALISED_ONLY_ALIASES.has(normalizedAlias) &&
          !/[A-Z]/.test(originalText[position.start])
        ) {
          continue;
        }

        found.push({
          fieldId: definition.fieldId,
          proposedValue: definition.value,
          start: position.start,
          end: position.end,
        });
      }
    }
  }

  return found;
}

function collectRegexMatches(matchingText) {
  const found = [];

  for (const definition of REGEX_DEFINITIONS) {
    const regex = new RegExp(
      definition.regex.source,
      definition.regex.flags
    );

    let match;

    while ((match = regex.exec(matchingText)) !== null) {
      let start = match.index;
      let end = match.index + match[0].length;

      while (end > start && /\s/.test(matchingText[end - 1])) {
        end -= 1;
      }

      if (end <= start) continue;

      const quote = matchingText.slice(start, end);

      if (
        definition.audiencePhrase &&
        !isLikelyAudiencePhrase(quote)
      ) {
        continue;
      }

      const proposedValue = quote
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 500);

      found.push({
        fieldId: definition.fieldId,
        proposedValue,
        start,
        end,
      });

      if (match[0].length === 0) {
        regex.lastIndex += 1;
      }
    }
  }

  return found;
}

function removeSameFieldOverlaps(candidates) {
  const sorted = [...candidates].sort((a, b) =>
    a.start - b.start ||
    (b.end - b.start) - (a.end - a.start) ||
    a.fieldId.localeCompare(b.fieldId)
  );

  const selected = [];

  for (const candidate of sorted) {
    const duplicate = selected.some(
      (previous) =>
        previous.fieldId === candidate.fieldId &&
        candidate.start < previous.end &&
        candidate.end > previous.start
    );

    if (!duplicate) {
      selected.push(candidate);
    }
  }

  return selected.sort((a, b) =>
    a.start - b.start ||
    a.end - b.end ||
    a.fieldId.localeCompare(b.fieldId)
  );
}

/**
 * Detects explicit project details for eight TrueBrief V1 fields.
 *
 * This detector only creates evidence-backed candidates.
 * It does not assign final labels or infer missing information.
 */
// "wedding footage" and "highlight reel" in one message describe one
// project, not two. Within one industry the most specific type (listed
// first) names them all, so they do not look like an unclear answer.
const PROJECT_TYPE_RANK = new Map(
  ALIAS_DEFINITIONS.filter((d) => d.fieldId === "projectType").map((d, i) => [d.value, i])
);

function mergeSameDomainProjectTypes(items) {
  const best = new Map();
  for (const item of items) {
    if (item.fieldId !== "projectType") continue;
    const domain = domainForProjectType(item.proposedValue);
    const rank = PROJECT_TYPE_RANK.get(item.proposedValue) ?? Infinity;
    const current = best.get(domain);
    if (!current || rank < current.rank) best.set(domain, { value: item.proposedValue, rank });
  }
  return items.map((item) =>
    item.fieldId === "projectType"
      ? { ...item, proposedValue: best.get(domainForProjectType(item.proposedValue)).value }
      : item
  );
}

export function detectProjectDetailsCandidates(source, options = {}) {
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

  const found = options.definitions
    ? collectAliasMatches(matchingText, source.text, options.definitions)
    : [
        ...collectAliasMatches(matchingText, source.text),
        ...collectRegexMatches(matchingText),
      ];

  const selected = mergeSameDomainProjectTypes(removeSameFieldOverlaps(found));
  const sourceHash = stableHash(source.sourceId);

  return selected.map((item, index) => {
    const quote = source.text.slice(item.start, item.end);

    return {
      candidateId:
        `cand-${options.idPrefix ?? "project-details"}-${sourceHash}-${item.fieldId}-${item.start}-${index}`,
      fieldId: item.fieldId,
      proposedValue: item.proposedValue,
      kind: getCandidateKind(quote),
      sourceId: source.sourceId,
      quote,
      start: item.start,
      end: item.end,
      detectorId: options.detectorId ?? DETECTOR_ID,
      origin: "rules",
    };
  });
}
// Industry words (for example "colour grading" for video, "catering" for an
// event). Run only after the industry is known, so "host it on Netlify" is
// never read as an event host.
const GUEST_COUNT_REGEX = /\b\d{1,3}(?:,\d{3})*\+?\s+(?:guests|attendees|people|participants|pax)\b/gi;
const NOT_A_PLACE = new Set([
  "January", "February", "March", "April", "May", "June", "July", "August",
  "September", "October", "November", "December", "Monday", "Tuesday",
  "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "The", "Our", "My",
]);
const EVENT_PLACE_REGEX = /\b(?:in|at)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/g;

// "200 guests" and "in Mumbai" for events: the number and the city are the
// details the planner needs, not just the word "guests".
function detectEventDetails(source) {
  const found = [];
  const push = (fieldId, value, start) =>
    found.push({
      candidateId: `cand-event-${fieldId}-${start}`,
      fieldId,
      proposedValue: value,
      kind: "concrete",
      sourceId: source.sourceId,
      quote: value,
      start,
      end: start + value.length,
      detectorId: "domain-detail-detector",
      origin: "rules",
    });
  for (const match of source.text.matchAll(GUEST_COUNT_REGEX)) {
    push("pagesAndScope", match[0], match.index);
  }
  for (const match of source.text.matchAll(EVENT_PLACE_REGEX)) {
    const place = match[1];
    if (NOT_A_PLACE.has(place.split(/\s+/)[0])) continue;
    push("technologyAndHosting", place, match.index + match[0].indexOf(place));
  }
  return found;
}

export function detectDomainDetailCandidates(source, domainId) {
  const domain = getDomain(domainId);
  if (!domain.aliases.length) return [];
  const candidates = detectProjectDetailsCandidates(source, {
    definitions: domain.aliases,
    idPrefix: `domain-${domain.id}`,
    detectorId: "domain-detail-detector",
  });
  if (domain.id === "website") {
    // "hamburger menu" or "navigation menu" is part of the layout, not a menu page.
    return candidates.filter(
      (c) =>
        !(c.proposedValue === "Menu" &&
          /\b(?:hamburger|navigation|nav|dropdown|drop-down|sidebar|side|mobile|top|main)\s+$/i.test(
            source.text.slice(Math.max(0, c.start - 15), c.start)
          ))
    );
  }
  if (domain.id !== "event" || source.acceptedForAnalysis === false) return candidates;
  const events = detectEventDetails(source);
  // A number of guests replaces the plain word "guests".
  const hasCount = events.some((c) => c.fieldId === "pagesAndScope");
  return [
    ...candidates.filter((c) => !(hasCount && c.proposedValue === "Guest count")),
    ...events,
  ];
}
