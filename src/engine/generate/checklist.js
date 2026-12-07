import { randomUUID } from "node:crypto";
import { getFieldDefinition } from "../data/fields.js";

export function generateChecklist(items) {
  if (!Array.isArray(items)) {
    throw new TypeError("Requirements must be an array.");
  }

  return items.map((item) => {
    const definition = getFieldDefinition(item.fieldId);

    if (!definition) {
      throw new Error(`Unknown field: ${item.fieldId}`);
    }

    const confirmed = item.label === "confirmed";

    return {
      itemId: `checklist-${randomUUID()}`,
      fieldId: item.fieldId,
      text: confirmed
        ? `Include ${definition.label}: ${item.value} in the agreed project scope.`
        : `Resolve ${definition.label} before work begins.`,
      group: confirmed
        ? "deliverable"
        : "resolve_before_start",
      checked: false,
      evidence: item.evidence,
    };
  });
}