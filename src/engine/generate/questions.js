import { randomUUID } from "node:crypto";
import { getFieldDefinition } from "../data/fields.js";
import { getFieldQuestion } from "../data/domains.js";

const STATUS_MULTIPLIERS = Object.freeze({
  conflicting: 1.5,
  missing: 1.0,
  unclear: 0.8,
});

function getPriority(score) {
  if (score >= 8) return "high";
  if (score >= 5) return "medium";
  return "low";
}

export function generateQuestions(items, domainId = "website") {
  if (!Array.isArray(items)) {
    throw new TypeError("Requirements must be an array.");
  }

  return items
    .filter((item) => item.label !== "confirmed")
    .map((item) => {
      const definition = getFieldDefinition(item.fieldId);

      if (!definition) {
        throw new Error(`Unknown field: ${item.fieldId}`);
      }

      const multiplier = STATUS_MULTIPLIERS[item.label];

      if (typeof multiplier !== "number") {
        throw new Error(`Unsupported unresolved status: ${item.label}`);
      }

      const score = definition.weight * multiplier;

      return {
        questionId: `question-${randomUUID()}`,
        fieldId: item.fieldId,
        text: getFieldQuestion(item.fieldId, domainId),
        score,
        priority: getPriority(score),
        unresolvedStatus: item.label,
        evidence: item.evidence,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}