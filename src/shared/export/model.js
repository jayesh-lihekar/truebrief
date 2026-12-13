import { getDomain, getFieldLabel } from "../../engine/data/domains.js";
// One export model for every format (Markdown, Word, PDF).
//
// Only verified values are exported: a Confirmed value is included only
// when every quote still matches its source text at its positions.
// Unclear and Missing fields show "To be confirmed"; Conflicting fields
// show both quotes and need a client decision. Pending or rejected
// replies are never exported as accepted.

import { FIELD_DEFINITIONS } from "../../engine/data/fields.js";

export const TO_BE_CONFIRMED = "To be confirmed";
export const CONFLICTING_TEXT = "Conflicting – needs client decision";

function quoteIsVerified(evidence, sourceMap) {
  const source = sourceMap.get(evidence?.sourceId);
  return Boolean(
    source &&
      evidence.verified === true &&
      Number.isInteger(evidence.start) &&
      Number.isInteger(evidence.end) &&
      evidence.end <= source.text.length &&
      source.text.slice(evidence.start, evidence.end) === evidence.quote
  );
}

function toQuote(evidence, sourceMap) {
  return {
    text: evidence.quote,
    sourceId: evidence.sourceId,
    sourceType: sourceMap.get(evidence.sourceId)?.sourceType ?? "original",
    start: evidence.start,
    end: evidence.end,
  };
}

function exportField(definition, item, sourceMap, domain) {
  const base = {
    fieldId: definition.id,
    label: getFieldLabel(definition.id, domain),
    analysisLabel: item?.label ?? "missing",
    notes: item?.notes ?? [],
  };

  if (!item) return { ...base, analysisLabel: "missing", notes: [], status: "to_be_confirmed", display: TO_BE_CONFIRMED, value: null, quotes: [] };

  const evidence = item.evidence ?? [];
  const allVerified = evidence.length > 0 && evidence.every((entry) => quoteIsVerified(entry, sourceMap));

  if (item.label === "confirmed" && item.value && allVerified) {
    return {
      ...base,
      status: "confirmed",
      display: item.value,
      value: item.value,
      quotes: evidence.map((entry) => toQuote(entry, sourceMap)),
    };
  }

  if (item.label === "conflicting" && allVerified) {
    return {
      ...base,
      status: "conflicting",
      display: CONFLICTING_TEXT,
      value: null,
      quotes: evidence.map((entry) => toQuote(entry, sourceMap)),
    };
  }

  // Unclear: keep the verified quotes so the report can show what the
  // client actually said, but never a confirmed value.
  const verifiedQuotes = evidence
    .filter((entry) => quoteIsVerified(entry, sourceMap))
    .map((entry) => toQuote(entry, sourceMap));
  return { ...base, status: "to_be_confirmed", display: TO_BE_CONFIRMED, value: null, quotes: verifiedQuotes };
}

// Whole-number percentages that always add up to 100 (largest remainder).
export function computePercentages(counts) {
  const keys = ["confirmed", "unclear", "missing", "conflicting"];
  const total = keys.reduce((sum, key) => sum + (counts?.[key] ?? 0), 0);
  if (total === 0) return { confirmed: 0, unclear: 0, missing: 0, conflicting: 0 };
  const raw = keys.map((key) => ((counts[key] ?? 0) * 100) / total);
  const floors = raw.map(Math.floor);
  let left = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((value, index) => ({ index, rest: value - floors[index] }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    floors[index] += 1;
    left -= 1;
  }
  return Object.fromEntries(keys.map((key, index) => [key, floors[index]]));
}

/**
 * briefState: { originalRequest, replies, currentAnalysis, changeHistory }
 * options.date: "YYYY-MM-DD" (defaults to today)
 */
export function buildExportModel(briefState, options = {}) {
  const analysis = briefState?.currentAnalysis;
  if (!analysis) throw new Error("There is no analyzed brief to export.");

  const date = options.date ?? new Date().toISOString().slice(0, 10);
  const sourceMap = new Map(analysis.sourceSegments.map((source) => [source.sourceId, source]));
  const itemsById = new Map(analysis.items.map((item) => [item.fieldId, item]));

  const fields = FIELD_DEFINITIONS.map((definition) =>
    exportField(definition, itemsById.get(definition.id), sourceMap, analysis.domain)
  );

  const projectType = fields.find((field) => field.fieldId === "projectType");
  const title = projectType?.status === "confirmed"
    ? `Project brief: ${projectType.value}`
    : "Project brief";

  const labelOf = new Map(FIELD_DEFINITIONS.map((field) => [field.id, getFieldLabel(field.id, analysis.domain)]));

  const counts = {
    confirmed: fields.filter((field) => field.status === "confirmed").length,
    unclear: fields.filter((field) => field.status !== "confirmed" && field.analysisLabel === "unclear").length,
    missing: fields.filter((field) => field.status !== "confirmed" && field.analysisLabel === "missing").length,
    conflicting: fields.filter((field) => field.status === "conflicting").length,
  };
  // A field the analysis called Confirmed but whose quote failed
  // verification is shown as Unclear: it still needs the client.
  counts.unclear += fields.length - (counts.confirmed + counts.unclear + counts.missing + counts.conflicting);

  const projectTypeValue = projectType?.status === "confirmed" ? projectType.value : null;

  return {
    title,
    reportTitle: "PROJECT BRIEF",
    projectName: analysis.projectName || projectTypeValue || "Untitled project",
    projectType: projectTypeValue || (analysis.domain && analysis.domain !== "general" ? getDomain(analysis.domain).label : "To be confirmed"),
    clientName: analysis.clientName || "Not provided",
    counts,
    percentages: computePercentages(counts),
    isComplete: counts.confirmed === fields.length,
    project: analysis.projectName || (projectType?.status === "confirmed" ? projectType.value : ""),
    date,
    version: analysis.version,
    fields,
    checklist: analysis.checklist.map((item) => ({
      text: item.text,
      group: item.group,
      checked: Boolean(item.checked),
    })),
    openQuestions: analysis.questions.map((question) => ({
      field: labelOf.get(question.fieldId) ?? question.fieldId,
      text: question.text,
      priority: question.priority,
    })),
    acceptedReplies: (briefState.replies ?? [])
      .filter((reply) => reply.status === "accepted" && reply.matchConfirmed === true)
      .map((reply) => ({
        field: labelOf.get(reply.matchedFieldId) ?? reply.matchedFieldId,
        text: reply.text,
      })),
    changeHistory: (briefState.changeHistory ?? []).flatMap((list) =>
      list.events.map((event) => ({
        version: list.toVersion,
        fieldId: event.fieldId,
        field: labelOf.get(event.fieldId) ?? event.fieldId,
        changeType: event.changeType,
        from: event.beforeLabel,
        to: event.afterLabel,
      }))
    ),
  };
}
