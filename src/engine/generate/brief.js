import { getFieldDefinition } from "../data/fields.js";

export function generateProjectBrief(items) {
  if (!Array.isArray(items)) {
    throw new TypeError("Requirements must be an array.");
  }

  const confirmed = items.filter(
    (item) => item.label === "confirmed"
  );

  const unresolved = items.filter(
    (item) => item.label !== "confirmed"
  );

  const sections = [
    "PROJECT BRIEF",
    "",
    "Confirmed project requirements:",
  ];

  if (confirmed.length === 0) {
    sections.push(
      "No project requirements have been confirmed yet."
    );
  } else {
    for (const item of confirmed) {
      const definition = getFieldDefinition(item.fieldId);

      if (!definition) {
        throw new Error(`Unknown field: ${item.fieldId}`);
      }

      sections.push(
        `- ${definition.label}: ${item.value}`
      );
    }
  }

  sections.push("");
  sections.push("Requirements needing clarification:");

  if (unresolved.length === 0) {
    sections.push("No unresolved requirements.");
  } else {
    for (const item of unresolved) {
      const definition = getFieldDefinition(item.fieldId);

      if (!definition) {
        throw new Error(`Unknown field: ${item.fieldId}`);
      }

      sections.push(
        `- ${definition.label}: ${item.label}`
      );
    }
  }

  return sections.join("\n");
}