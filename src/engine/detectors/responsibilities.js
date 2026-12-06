import { findWhitespaceFlexibleTermPositions, normaliseForMatching } from "../normalise.js";

const RESOURCE_DEFINITIONS = Object.freeze([
  {
    id: "content",
    canonical: "content",
    aliases: [
      "written content",
      "website content",
      "website copy",
      "content",
      "copy",
      "text",
    ],
  },
  {
    id: "images",
    canonical: "images",
    aliases: [
      "visual assets",
      "photographs",
      "pictures",
      "photos",
      "images",
      "image",
    ],
  },
  {
    id: "logo",
    canonical: "logo",
    aliases: ["brand assets", "logo"],
  },
  {
    id: "domain",
    canonical: "domain name",
    aliases: ["domain name", "domain"],
  },
  {
    id: "hosting",
    canonical: "hosting",
    aliases: ["web hosting", "hosting"],
  },
  {
    id: "server",
    canonical: "server",
    aliases: ["server infrastructure", "server"],
  },
  {
    id: "security",
    canonical: "SSL certificate",
    aliases: ["ssl certificate", "ssl"],
  },
  {
    id: "maintenance",
    canonical: "website maintenance",
    aliases: [
      "ongoing maintenance",
      "website maintenance",
      "maintenance",
    ],
  },
  {
    id: "design",
    canonical: "design",
    aliases: ["ui design", "design assets", "design"],
  },
  {
    id: "development",
    canonical: "development",
    aliases: ["website development", "development", "coding"],
  },
  {
    id: "productInfo",
    canonical: "product information",
    aliases: [
      "product information",
      "product details",
      "catalog data",
    ],
  },
]);

const ACTOR_PATTERN =
  "the\\s+client|client|the\\s+customer|customer|requester|" +
  "our\\s+development\\s+team|development\\s+team|" +
  "our\\s+team|our\\s+agency|service\\s+provider|" +
  "agency|developer|vendor|we|i";

const MODAL_PATTERN =
  "will|shall|must|can|may|might|could|should";

const ACTION_PATTERN =
  "responsible\\s+for|take\\s+care\\s+of|" +
  "provide|provides|providing|provided|" +
  "supply|supplies|supplying|supplied|" +
  "send|sends|sending|sent|" +
  "share|shares|sharing|shared|" +
  "prepare|prepares|preparing|prepared|" +
  "create|creates|creating|created|" +
  "write|writes|writing|written|" +
  "manage|manages|managing|managed|" +
  "handle|handles|handling|handled|" +
  "arrange|arranges|arranging|arranged|" +
  "maintain|maintains|maintaining|maintained|" +
  "deliver|delivers|delivering|delivered";

const ROLE_ACTION_REGEX_SOURCE =
  `\\b(?<actor>${ACTOR_PATTERN})\\b\\s+` +
  `(?:(?<modal>${MODAL_PATTERN})\\s+)?` +
  `(?:(?:be|is|are)\\s+)?` +
  `(?<action>${ACTION_PATTERN})\\b`;

const PASSIVE_ACTION_PATTERN =
  "provided|supplied|sent|shared|prepared|created|" +
  "written|managed|handled|arranged|maintained|delivered";

const HEDGE_MODALS = new Set([
  "can",
  "may",
  "might",
  "could",
  "should",
]);

const ACTION_LABELS = Object.freeze({
  "responsible for": "is responsible for",

  provide: "provides",
  provides: "provides",
  providing: "provides",
  provided: "provides",

  supply: "supplies",
  supplies: "supplies",
  supplying: "supplies",
  supplied: "supplies",

  send: "sends",
  sends: "sends",
  sending: "sends",
  sent: "sends",

  share: "shares",
  shares: "shares",
  sharing: "shares",
  shared: "shares",

  prepare: "prepares",
  prepares: "prepares",
  preparing: "prepares",
  prepared: "prepares",

  create: "creates",
  creates: "creates",
  creating: "creates",
  created: "creates",

  write: "writes",
  writes: "writes",
  writing: "writes",
  written: "writes",

  manage: "manages",
  manages: "manages",
  managing: "manages",
  managed: "manages",

  handle: "handles",
  handles: "handles",
  handling: "handles",
  handled: "handles",

  arrange: "arranges",
  arranges: "arranges",
  arranging: "arranges",
  arranged: "arranges",

  maintain: "maintains",
  maintains: "maintains",
  maintaining: "maintains",
  maintained: "maintains",

  deliver: "delivers",
  delivers: "delivers",
  delivering: "delivers",
  delivered: "delivers",

  "take care of": "takes care of",
});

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
function getSentenceStart(text, position) {
  let start = position;

  while (start > 0) {
    const previousCharacter = text[start - 1];

    if (/[.!?;]/.test(previousCharacter)) {
      break;
    }

    // A single newline is whitespace.
    // A blank line separates paragraphs.
    if (previousCharacter === "\n") {
      let previousLineCharacter = start - 2;

      while (
        previousLineCharacter >= 0 &&
        /[ \t\r]/.test(text[previousLineCharacter])
      ) {
        previousLineCharacter -= 1;
      }

      if (
        previousLineCharacter >= 0 &&
        text[previousLineCharacter] === "\n"
      ) {
        break;
      }
    }

    start -= 1;
  }

  return start;
}

function getActorLabel(actor) {
  const normalized = actor.toLowerCase().replace(/\s+/g, " ").trim();

  if (
    normalized === "client" ||
    normalized === "the client" ||
    normalized === "customer" ||
    normalized === "the customer"
  ) {
    return "Client";
  }

  if (
    normalized === "agency" ||
    normalized === "our agency" ||
    normalized === "developer" ||
    normalized === "development team" ||
    normalized === "our development team" ||
    normalized === "service provider" ||
    normalized === "vendor"
  ) {
    return "Service provider";
  }

  // "We", "I", and "our team" refer to the requester's side.
  // Do not automatically treat them as the service provider.
  if (
    normalized === "we" ||
    normalized === "i" ||
    normalized === "our team" ||
    normalized === "requester"
  ) {
    return "Requester";
  }

  return null;
}

function getActionLabel(action) {
  const normalized = action.toLowerCase().replace(/\s+/g, " ").trim();

  return ACTION_LABELS[normalized] ?? null;
}

function isHedge(modal) {
  return HEDGE_MODALS.has(String(modal ?? "").toLowerCase());
}

function stableHash(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

function findPrefixResponsibility(text, resourcePosition) {
  const sentenceStart = getSentenceStart(text, resourcePosition.start);

  const prefix = text.slice(
    sentenceStart,
    resourcePosition.start
  );

  const matches = [
    ...prefix.matchAll(
      new RegExp(ROLE_ACTION_REGEX_SOURCE, "gi")
    ),
  ];

  if (matches.length === 0) {
    return null;
  }

  // The nearest explicit actor-action relation is preferred.
  const match = matches[matches.length - 1];

  const actor = getActorLabel(match.groups.actor);
  const action = getActionLabel(match.groups.action);

  if (!actor || !action) {
    return null;
  }

  const actionEnd =
    sentenceStart + match.index + match[0].length;

  // Avoid assigning a resource to a very distant action.
  if (resourcePosition.start - actionEnd > 100) {
    return null;
  }

  // Do not carry an earlier action across a subordinate clause.
  // Example: "agency creates design using content provided by client".
  const bridge = text.slice(actionEnd, resourcePosition.start);

  if (
    /\b(?:using|with|from|via|through|provided|supplied|sent|shared|prepared|created|written|managed|handled|arranged|maintained|delivered)\b/i.test(
      bridge
    )
  ) {
    return null;
  }

  return {
    start: sentenceStart + match.index,
    end: resourcePosition.end,
    actor,
    action,
    kind: isHedge(match.groups.modal) ? "hedge" : "concrete",
  };
}

function findPassiveResponsibility(text, resourcePosition) {
  const tail = text.slice(resourcePosition.end);

  const passiveRegex = new RegExp(
    `^\\s+(?:(?<modal>${MODAL_PATTERN})\\s+)?` +
    `(?:(?:be|is|are)\\s+)?` +
    `(?<action>${PASSIVE_ACTION_PATTERN})\\s+by\\s+` +
    `(?<actor>${ACTOR_PATTERN})\\b`,
    "i"
  );

  const match = tail.match(passiveRegex);

  if (!match) return null;

  const actor = getActorLabel(match.groups.actor);
  const action = getActionLabel(match.groups.action);

  if (!actor || !action) return null;

  return {
    start: resourcePosition.start,
    end: resourcePosition.end + match[0].length,
    actor,
    action,
    kind: isHedge(match.groups.modal) ? "hedge" : "concrete",
  };
}

function collectResponsibilities(text) {
  const found = [];

  for (const resource of RESOURCE_DEFINITIONS) {
    for (const alias of resource.aliases) {
      const normalizedAlias = normaliseForMatching(alias);
      const positions = findTermPositions(text, normalizedAlias);

      for (const position of positions) {
        const prefixMatch = findPrefixResponsibility(text, position);

        if (prefixMatch) {
          found.push({
            ...prefixMatch,
            resourceId: resource.id,
            resource: resource.canonical,
          });
        }

        const passiveMatch = findPassiveResponsibility(text, position);

        if (passiveMatch) {
          found.push({
            ...passiveMatch,
            resourceId: resource.id,
            resource: resource.canonical,
          });
        }
      }
    }
  }

  // Prefer longer aliases for the same resource.
  // Different resources in one sentence must both survive.
  found.sort((a, b) =>
    a.start - b.start ||
    (b.end - b.start) - (a.end - a.start)
  );

  const selected = [];

  for (const candidate of found) {
    const duplicate = selected.some(
      (previous) =>
        previous.resourceId === candidate.resourceId &&
        candidate.start < previous.end &&
        candidate.end > previous.start
    );

    if (!duplicate) {
      selected.push(candidate);
    }
  }

  return selected.sort((a, b) =>
    a.start - b.start ||
    a.end - b.end
  );
}

/**
 * Detects explicit responsibility assignments.
 *
 * The detector creates candidates only.
 * It does not decide final requirement labels.
 */
export function detectResponsibilityCandidates(source) {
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

  const responsibilities = collectResponsibilities(matchingText);
  const sourceHash = stableHash(source.sourceId);

  return responsibilities.map((item, index) => ({
    candidateId:
      `cand-responsibility-${sourceHash}-${item.start}-${index}`,
    fieldId: "responsibilities",
    proposedValue: `${item.actor} ${item.action} ${item.resource}`,
    kind: item.kind,
    sourceId: source.sourceId,
    quote: source.text.slice(item.start, item.end),
    start: item.start,
    end: item.end,
    detectorId: "responsibility-detector",
    origin: "rules",
  }));
}


const RESPONSIBILITY_FIELD_MAPPINGS = Object.freeze({
  content: "contentAndAssets",
  images: "contentAndAssets",
  logo: "contentAndAssets",
  productInfo: "contentAndAssets",

  domain: "technologyAndHosting",
  hosting: "technologyAndHosting",
  server: "technologyAndHosting",
  security: "technologyAndHosting",

  maintenance: "supportAndMaintenance",
});

const MAPPING_DETECTOR_ID = "responsibility-field-mapping-detector";

/**
 * Maps explicit resource responsibilities into their related requirement
 * fields. The original responsibility detector remains unchanged.
 *
 * Mapped candidates preserve the exact source quote and positions.
 * The complete actor-action-resource value is retained.
 */
export function detectResponsibilityFieldMappingCandidates(source) {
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

  // Use internal responsibility records so resourceId is retained.
  // Public CandidateSchema output intentionally does not expose this metadata.
  const responsibilities = collectResponsibilities(matchingText);
  const sourceHash = stableHash(source.sourceId);

  return responsibilities.flatMap((item, index) => {
    const fieldId = RESPONSIBILITY_FIELD_MAPPINGS[item.resourceId];

    if (!fieldId) {
      return [];
    }

    return [{
      candidateId:
        `cand-responsibility-map-${sourceHash}-${item.start}-${index}-${fieldId}`,
      fieldId,
      proposedValue: `${item.actor} ${item.action} ${item.resource}`,
      kind: item.kind,
      sourceId: source.sourceId,
      quote: source.text.slice(item.start, item.end),
      start: item.start,
      end: item.end,
      detectorId: MAPPING_DETECTOR_ID,
      origin: "rules",
    }];
  });
}