// Merge verified AI suggestions into a rules-based analysis.
//
// Rules stay the base. The AI can only suggest:
// - A verified AI quote may turn a Missing or Unclear field into Unclear
//   with the "ai_verified" source. It is never Confirmed on its own: the
//   user still has to confirm it with the client.
// - It never overwrites a rules-Confirmed value. If it disagrees with a
//   rules-Confirmed single value, the field becomes Conflicting with both
//   quotes, so the user decides.
// - It never creates Missing, and never changes a Conflicting field.

import { verifyCandidates } from "./verify.js";
import { getFieldDefinition } from "./data/fields.js";
import { generateProjectBrief } from "./generate/brief.js";
import { generateChecklist } from "./generate/checklist.js";
import { generateQuestions } from "./generate/questions.js";
import { AnalysisResultSchema } from "../shared/schemas.js";

const MISSING_NOTE = "No verified information was found for this requirement.";
const AI_NOTE = "AI suggestion - confirm with client.";
const DISAGREE_NOTE =
  "Rules and an AI suggestion found different values. Clarification is required.";

function normalize(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

function overlaps(a, b) {
  return a.sourceId === b.sourceId && a.start < b.end && a.end > b.start;
}

function toCandidates(aiCandidates, source) {
  return aiCandidates.map((entry, index) => ({
    candidateId: `cand-ai-${index}`,
    fieldId: entry.fieldId,
    proposedValue: (entry.value ?? entry.quote).trim().slice(0, 500) || entry.quote,
    kind: entry.suggestedStatus === "confirmed" ? "concrete" : "vague",
    sourceId: source.sourceId,
    quote: entry.quote,
    start: null,
    end: null,
    detectorId: "ai-suggester",
    origin: "ai",
  }));
}

function countLabels(items) {
  const counts = { confirmed: 0, unclear: 0, missing: 0, conflicting: 0, total: items.length };
  for (const item of items) counts[item.label] += 1;
  return counts;
}

function mergeField(item, verifiedEntries, notesByCandidate) {
  if (verifiedEntries.length === 0) return item;

  const aiEvidence = verifiedEntries
    .map(({ evidence }) => evidence)
    .filter((evidence) => !item.evidence.some((existing) => overlaps(existing, evidence)));

  if (item.label === "conflicting") return item;

  if (item.label === "confirmed") {
    const definition = getFieldDefinition(item.fieldId);
    if (definition?.multiValue) return item;

    const disagreeing = verifiedEntries
      .filter(({ candidate }) => candidate.kind === "concrete")
      .map(({ evidence }) => evidence)
      .filter(
        (evidence) =>
          !item.evidence.some((existing) => overlaps(existing, evidence)) &&
          normalize(evidence.extractedValue) !== normalize(item.value)
      );

    if (disagreeing.length === 0) return item;

    return {
      ...item,
      label: "conflicting",
      value: null,
      evidence: [...item.evidence, ...disagreeing],
      notes: [DISAGREE_NOTE],
      source: "mixed",
    };
  }

  if (aiEvidence.length === 0) return item;

  // The AI quote is shown as a suggestion to confirm with the client.

  const aiNotes = verifiedEntries
    .map(({ candidate }) => notesByCandidate.get(candidate.candidateId))
    .filter(Boolean)
    .map((note) => `AI note: ${note}`);

  return {
    ...item,
    label: "unclear",
    value: null,
    evidence: [...item.evidence, ...aiEvidence],
    notes: [
      ...item.notes.filter((note) => note !== MISSING_NOTE),
      AI_NOTE,
      ...aiNotes,
    ].slice(0, 6),
    source: item.label === "missing" ? "ai_verified" : "mixed",
  };
}

/**
 * Returns { analysis, aiAccepted, aiRejected }.
 */
export function mergeAiCandidates(rulesAnalysis, aiCandidates, sources) {
  const original = sources.find((source) => source.sourceType === "original");
  const candidates = toCandidates(aiCandidates, original);
  const verification = verifyCandidates(candidates, sources);

  const notesByCandidate = new Map(
    candidates.map((candidate, index) => [
      candidate.candidateId,
      aiCandidates[index].note?.trim().slice(0, 200),
    ])
  );

  const items = rulesAnalysis.items.map((item) =>
    mergeField(
      item,
      verification.verified.filter(({ candidate }) => candidate.fieldId === item.fieldId),
      notesByCandidate
    )
  );

  const analysis = AnalysisResultSchema.parse({
    ...rulesAnalysis,
    items,
    counts: countLabels(items),
    projectBrief: generateProjectBrief(items),
    checklist: generateChecklist(items),
    questions: generateQuestions(items, rulesAnalysis.domain),
  });

  return {
    analysis,
    aiAccepted: verification.verified.length,
    aiRejected: verification.rejectedCount,
  };
}
