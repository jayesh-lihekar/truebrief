import {
  CandidateSchema,
  EvidenceSchema,
  RequirementItemSchema,
} from "../shared/schemas.js";

import {
  getAllFieldIds,
  getFieldDefinition,
} from "./data/fields.js";

// "Client provides logo" or "Client sends logo" already says "Logo": drop
// the plain duplicate.
const HANDOVER_VERBS = ["provides", "sends", "supplies", "shares", "gives", "delivers", "uploads"];

function dedupeMultiValues(values) {
  const lower = values.map((value) => String(value).toLowerCase());
  return values.filter((value, index) => {
    const plain = lower[index];
    if (lower.indexOf(plain) !== index) return false;
    return !lower.some(
      (other, otherIndex) =>
        otherIndex !== index && other !== plain &&
        HANDOVER_VERBS.some((verb) => other.endsWith(` ${verb} ${plain}`))
    );
  });
}

function normalizeValue(value) {
  return String(value)
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function validateVerifiedEntry(entry, index) {
  if (!entry || typeof entry !== "object") {
    throw new TypeError(`Invalid verified entry at index ${index}.`);
  }

  const candidateResult = CandidateSchema.safeParse(entry.candidate);

  if (!candidateResult.success) {
    throw new TypeError(`Invalid candidate at index ${index}.`);
  }

  const evidenceResult = EvidenceSchema.safeParse(entry.evidence);

  if (!evidenceResult.success) {
    throw new TypeError(`Invalid evidence at index ${index}.`);
  }

  const candidate = candidateResult.data;
  const evidence = evidenceResult.data;

  if (
    evidence.verified !== true ||
    evidence.candidateId !== candidate.candidateId ||
    evidence.sourceId !== candidate.sourceId ||
    evidence.origin !== candidate.origin ||
    evidence.extractedValue !== candidate.proposedValue
  ) {
    throw new Error(`Candidate and evidence mismatch at index ${index}.`);
  }

  return { candidate, evidence };
}

function classifyField(entries, fieldId) {
  const definition = getFieldDefinition(fieldId);

  if (!definition) {
    throw new Error(`Missing field definition: ${fieldId}`);
  }

  const concreteEntries = entries.filter(
    ({ candidate }) =>
      candidate.kind === "concrete" &&
      typeof candidate.proposedValue === "string" &&
      candidate.proposedValue.trim().length > 0
  );

  const distinctValues = new Map();

  for (const entry of concreteEntries) {
    const key = normalizeValue(entry.candidate.proposedValue);

    if (!distinctValues.has(key)) {
      distinctValues.set(key, []);
    }

    distinctValues.get(key).push(entry);
  }

  let label;
  let value = null;
  let evidence = [];
  let notes = [];

  if (distinctValues.size >= 2 && definition.multiValue === true) {
    // Several values can all be true at once (for example several pages).
    label = "confirmed";

    // Drop a value found only inside a longer match of another value:
    // "notifications" inside "push notifications".
    const allGroups = [...distinctValues.values()];
    const groups = allGroups.filter((group) =>
      !group.every(({ evidence: inner }) =>
        allGroups.some(
          (other) =>
            other !== group &&
            other.some(
              ({ evidence: outer }) =>
                outer.sourceId === inner.sourceId &&
                outer.start <= inner.start &&
                outer.end >= inner.end &&
                (outer.end - outer.start > inner.end - inner.start ||
                  String(other[0].candidate.proposedValue).length >
                    String(group[0].candidate.proposedValue).length) &&
                String(other[0].candidate.proposedValue)
                  .toLowerCase()
                  .includes(String(inner.quote).toLowerCase())
            )
        )
      )
    );

    value = dedupeMultiValues(groups.map((group) => group[0].candidate.proposedValue))
      .join(", ")
      .slice(0, 1000);
    evidence = groups.flat().map((entry) => entry.evidence);
  } else if (distinctValues.size >= 2) {
    evidence = [...distinctValues.values()]
      .flat()
      .map((entry) => entry.evidence);

    // Two different values for one single-value field contradict each
    // other, whether they come from one message or from a later reply.
    label = "conflicting";
    notes = [
      "Multiple different verified values were detected. Clarification is required.",
    ];
  } else if (distinctValues.size === 1) {
    label = "confirmed";

    const [group] = distinctValues.values();

    value = group[0].candidate.proposedValue;
    evidence = group.map((entry) => entry.evidence);
  } else if (entries.length > 0) {
    label = "unclear";

    evidence = entries
      .filter(
        ({ candidate }) =>
          candidate.kind === "vague" ||
          candidate.kind === "hedge"
      )
      .map((entry) => entry.evidence);

    notes = [
      "The request contains non-specific information. More clarification is required.",
    ];
  } else {
    label = "missing";

    notes = [
      "No verified information was found for this requirement.",
    ];
  }

  const result = RequirementItemSchema.safeParse({
    fieldId,
    label,
    value,
    evidence,
    notes,
  });

  if (!result.success) {
    throw new Error(
      `Requirement validation failed for ${fieldId}: ${result.error.message}`
    );
  }

  return result.data;
}

/**
 * Convert verified candidates into exactly 13 requirement items.
 *
 * Input:
 *   [{ candidate, evidence }]
 *
 * Output:
 *   RequirementItemSchema-valid array.
 *
 * This module does not run detectors or modify source text.
 */
export function labelVerifiedCandidates(verifiedCandidates) {
  if (!Array.isArray(verifiedCandidates)) {
    throw new TypeError("Verified candidates must be an array.");
  }

  const fieldIds = getAllFieldIds();

  if (fieldIds.length !== 13) {
    throw new Error(
      `Expected 13 requirement fields, received ${fieldIds.length}.`
    );
  }

  const grouped = new Map(
    fieldIds.map((fieldId) => [fieldId, []])
  );

  verifiedCandidates.forEach((entry, index) => {
    const verified = validateVerifiedEntry(entry, index);
    const fieldId = verified.candidate.fieldId;

    if (!grouped.has(fieldId)) {
      throw new Error(`Unknown requirement field: ${fieldId}`);
    }

    grouped.get(fieldId).push(verified);
  });

  return fieldIds.map((fieldId) =>
    classifyField(grouped.get(fieldId), fieldId)
  );
}

export const classifyVerifiedCandidates = labelVerifiedCandidates;