import { normaliseSources } from "../engine/normalise.js";
import { runAllDetectorsForSources } from "../engine/detectors/index.js";
import { verifyCandidates } from "../engine/verify.js";
import { FIELD_DEFINITIONS, getFieldDefinition } from "../engine/data/fields.js";
import {
  FIELD_IDS,
  QUESTION_PRIORITY_THRESHOLDS,
  STATUS_MULTIPLIERS,
} from "../shared/constants.js";

/**
 * Deterministic client-side analyzer fallback using the verified
 * stage 1-3 rule engine modules when /api/analyze or /api/reply
 * returns 501 (not yet implemented on the backend).
 */

function createId(prefix) {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${randomPart}`;
}

function getPriority(score) {
  if (score >= QUESTION_PRIORITY_THRESHOLDS.high) return "high";
  if (score >= QUESTION_PRIORITY_THRESHOLDS.medium) return "medium";
  return "low";
}

function normalizeComparable(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function buildRequirementItem(fieldId, verifiedEntries) {
  const concrete = verifiedEntries.filter(
    (entry) => entry.candidate.kind === "concrete"
  );
  const vagueOrHedge = verifiedEntries.filter(
    (entry) => entry.candidate.kind !== "concrete"
  );

  if (concrete.length > 0) {
    const distinctMap = new Map();
    for (const entry of concrete) {
      const key = normalizeComparable(entry.evidence.extractedValue);
      if (!distinctMap.has(key)) {
        distinctMap.set(key, entry.evidence);
      }
    }

    const supportsConflict =
      fieldId === "budget" ||
      fieldId === "deadline" ||
      fieldId === "revisionPolicy";

    if (supportsConflict && distinctMap.size >= 2) {
      const conflictingEvidence = Array.from(distinctMap.values());
      return {
        fieldId,
        label: "conflicting",
        value: null,
        evidence: conflictingEvidence,
        notes: [
          `Conflicting values detected: ${conflictingEvidence
            .map((ev) => ev.extractedValue)
            .join(" vs. ")}.`,
        ],
      };
    }

    const uniqueValues = Array.from(distinctMap.values()).map(
      (ev) => ev.extractedValue
    );

    return {
      fieldId,
      label: "confirmed",
      value: uniqueValues.join(", "),
      evidence: concrete.map((entry) => entry.evidence),
      notes:
        vagueOrHedge.length > 0
          ? [
              `Additional vague phrasing noted: ${vagueOrHedge
                .map((e) => `"${e.evidence.quote}"`)
                .join(", ")}.`,
            ]
          : [],
    };
  }

  if (vagueOrHedge.length > 0) {
    return {
      fieldId,
      label: "unclear",
      value: null,
      evidence: vagueOrHedge.map((entry) => entry.evidence),
      notes: [
        `Client used vague or hedged phrasing (${vagueOrHedge
          .map((entry) => `"${entry.evidence.quote}"`)
          .join(", ")}).`,
      ],
    };
  }

  return {
    fieldId,
    label: "missing",
    value: null,
    evidence: [],
    notes: ["Not mentioned in the analyzed client messages."],
  };
}

function buildBriefSummary(items, rawText) {
  const byId = new Map(items.map((item) => [item.fieldId, item]));
  const projectType = byId.get("projectType");
  const pages = byId.get("pagesAndScope");
  const features = byId.get("features");
  const assets = byId.get("contentAndAssets");
  const deadline = byId.get("deadline");
  const budget = byId.get("budget");

  const parts = [];

  if (projectType?.label === "confirmed" && projectType.value) {
    parts.push(`Project scope centers on a ${projectType.value.toLowerCase()}`);
  } else {
    parts.push("A client project");
  }

  if (pages?.label === "confirmed" && pages.value) {
    parts.push(`including ${pages.value}`);
  }

  if (features?.label === "confirmed" && features.value) {
    parts.push(`with ${features.value}`);
  }

  if (assets?.label === "confirmed" && assets.value) {
    parts.push(`(${assets.value})`);
  }

  let summary = `${parts.join(" ")}.`;

  const constraints = [];
  if (deadline?.label === "confirmed" && deadline.value) {
    constraints.push(`Target deadline: ${deadline.value}`);
  } else if (deadline?.label === "unclear") {
    constraints.push("timeline needs an exact target date");
  }

  if (budget?.label === "confirmed" && budget.value) {
    constraints.push(`Budget: ${budget.value}`);
  } else if (budget?.label === "unclear") {
    constraints.push("budget needs a confirmed figure");
  }

  if (constraints.length > 0) {
    summary += ` Key constraints: ${constraints.join("; ")}.`;
  } else if (parts.length === 1) {
    const trimmed = rawText.trim().slice(0, 180);
    summary = `${trimmed}${rawText.trim().length > 180 ? "..." : ""}`;
  }

  return summary;
}

function buildChecklist(items) {
  const checklist = [];

  for (const item of items) {
    const def = getFieldDefinition(item.fieldId);
    const label = def?.label ?? item.fieldId;

    if (item.label === "confirmed" && item.value) {
      checklist.push({
        itemId: `chk-${item.fieldId}`,
        fieldId: item.fieldId,
        text: `${label}: ${item.value}`,
        group: "deliverable",
        checked: false,
        evidence: item.evidence,
      });
    } else if (item.label === "conflicting" || item.label === "unclear") {
      checklist.push({
        itemId: `chk-resolve-${item.fieldId}`,
        fieldId: item.fieldId,
        text:
          item.label === "conflicting"
            ? `Resolve conflicting ${label.toLowerCase()} statements before kickoff`
            : `Clarify ${label.toLowerCase()} details with the client`,
        group: "resolve_before_start",
        checked: false,
        evidence: item.evidence,
      });
    } else if (
      item.label === "missing" &&
      def &&
      def.weight >= 8
    ) {
      checklist.push({
        itemId: `chk-missing-${item.fieldId}`,
        fieldId: item.fieldId,
        text: `Confirm ${label.toLowerCase()} before starting work`,
        group: "resolve_before_start",
        checked: false,
        evidence: [],
      });
    }
  }

  return checklist;
}

function buildQuestions(items) {
  const questions = [];

  for (const item of items) {
    if (item.label === "confirmed") continue;
    const def = getFieldDefinition(item.fieldId);
    if (!def) continue;

    const multiplier = STATUS_MULTIPLIERS[item.label] ?? 1.0;
    const score = Number((def.weight * multiplier).toFixed(2));
    const text =
      item.label === "conflicting"
        ? `You mentioned conflicting details for ${def.label.toLowerCase()}. Which value should we treat as final?`
        : def.questionTemplate;

    questions.push({
      questionId: `q-${item.fieldId}`,
      fieldId: item.fieldId,
      text,
      score,
      priority: getPriority(score),
      unresolvedStatus: item.label,
      evidence: item.evidence,
    });
  }

  return questions
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}

export function runFallbackAnalysis(sources, options = {}) {
  const briefId = options.briefId ?? createId("brief");
  const version = options.version ?? 1;
  const analysisId = createId("analysis");

  const normalised = normaliseSources(sources);
  const candidates = runAllDetectorsForSources(normalised);
  const verification = verifyCandidates(candidates, normalised);

  const byField = new Map(FIELD_IDS.map((id) => [id, []]));
  for (const entry of verification.verified) {
    if (byField.has(entry.candidate.fieldId)) {
      byField.get(entry.candidate.fieldId).push(entry);
    }
  }

  const items = FIELD_DEFINITIONS.map((def) =>
    buildRequirementItem(def.id, byField.get(def.id) ?? [])
  );

  const counts = {
    confirmed: items.filter((item) => item.label === "confirmed").length,
    unclear: items.filter((item) => item.label === "unclear").length,
    missing: items.filter((item) => item.label === "missing").length,
    conflicting: items.filter((item) => item.label === "conflicting").length,
    total: items.length,
  };

  const acceptedTexts = sources
    .filter((source) => source.acceptedForAnalysis !== false)
    .map((source) => source.text)
    .join(" ");

  const publicSources = sources.map((source) => ({
    sourceId: source.sourceId,
    sourceType: source.sourceType,
    sequence: source.sequence,
    text: source.text,
    acceptedForAnalysis: source.acceptedForAnalysis !== false,
  }));

  const isFallbackForAI = Boolean(options.useAI);

  return {
    analysisId,
    briefId,
    version,
    sourceSegments: publicSources,
    items,
    counts,
    projectBrief: buildBriefSummary(items, acceptedTexts),
    checklist: buildChecklist(items),
    questions: buildQuestions(items),
    rejectedCandidateCount: verification.rejectedCount,
    processingMode: isFallbackForAI ? "rules_fallback" : "rules_only",
    usedAI: false,
    warnings: isFallbackForAI
      ? ["AI-assisted mode unavailable; deterministic rules-only fallback was used."]
      : [],
  };
}

export function runFallbackAnalyzeRequest(requestText, options = {}) {
  const briefId = createId("brief");
  const originalSource = {
    sourceId: createId("src-orig"),
    sourceType: "original",
    sequence: 0,
    text: requestText,
    acceptedForAnalysis: true,
  };

  const currentAnalysis = runFallbackAnalysis([originalSource], {
    briefId,
    version: 1,
    useAI: Boolean(options.useAI),
  });

  return {
    briefId,
    version: 1,
    originalRequest: originalSource,
    replies: [],
    currentAnalysis,
    changeHistory: [],
  };
}

export function runFallbackReply(
  briefState,
  replyText,
  matchedFieldId,
  questionId = null,
  options = {}
) {
  const nextVersion = (briefState.version ?? 1) + 1;
  const replySourceId = createId("src-reply");
  const replyId = createId("reply");

  const replySource = {
    sourceId: replySourceId,
    sourceType: "reply",
    sequence: (briefState.replies?.length ?? 0) + 1,
    text: replyText,
    acceptedForAnalysis: true,
  };

  const replyRecord = {
    replyId,
    sourceId: replySourceId,
    text: replyText,
    questionId: questionId ?? null,
    matchedFieldId,
    matchConfirmed: true,
    status: "accepted",
  };

  const acceptedReplySources = (briefState.replies ?? [])
    .filter((entry) => entry.status === "accepted")
    .map((entry, idx) => ({
      sourceId: entry.sourceId,
      sourceType: "reply",
      sequence: idx + 1,
      text: entry.text,
      acceptedForAnalysis: true,
    }));

  const allSources = [
    briefState.originalRequest,
    ...acceptedReplySources,
    replySource,
  ];

  const nextAnalysis = runFallbackAnalysis(allSources, {
    briefId: briefState.briefId,
    version: nextVersion,
    useAI: Boolean(options.useAI),
  });

  // Analyze the new reply independently so user-confirmed replies can
  // cleanly resolve missing, unclear, or conflicting fields unless the
  // reply itself remains vague or internally contradictory.
  const replyNormalised = normaliseSources([
    {
      ...replySource,
      sourceType: "original",
      sequence: 0,
    },
  ]);
  const replyCandidates = runAllDetectorsForSources(replyNormalised);
  const replyVerification = verifyCandidates(replyCandidates, replyNormalised);
  const replyFieldEntries = replyVerification.verified.filter(
    (entry) => entry.candidate.fieldId === matchedFieldId
  );
  const replyMatched = buildRequirementItem(matchedFieldId, replyFieldEntries);
  const matchedItem = nextAnalysis.items.find(
    (item) => item.fieldId === matchedFieldId
  );

  let updatedMatchedItem = false;

  if (matchedItem && matchedItem.label === "conflicting") {
    if (replyMatched?.label === "confirmed") {
      matchedItem.label = "confirmed";
      matchedItem.value = replyMatched.value;
      matchedItem.evidence = replyMatched.evidence;
      matchedItem.notes = ["Conflict resolved via confirmed client reply."];
      updatedMatchedItem = true;
    }
  } else if (
    matchedItem &&
    (matchedItem.label === "missing" || matchedItem.label === "unclear")
  ) {
    if (replyMatched?.label === "confirmed") {
      matchedItem.label = "confirmed";
      matchedItem.value = replyMatched.value;
      matchedItem.evidence = replyMatched.evidence;
      matchedItem.notes = ["Confirmed via user-matched client reply."];
      updatedMatchedItem = true;
    } else if (replyMatched?.label === "missing") {
      matchedItem.label = "confirmed";
      matchedItem.value = replyText.trim();
      matchedItem.evidence = [
        {
          evidenceId: createId("ev-reply"),
          candidateId: null,
          sourceId: replySourceId,
          quote: replyText,
          start: 0,
          end: replyText.length,
          extractedValue: replyText.trim(),
          origin: "rules",
          verified: true,
        },
      ];
      matchedItem.notes = ["Confirmed via user-matched client reply."];
      updatedMatchedItem = true;
    }
  }

  if (updatedMatchedItem) {
    nextAnalysis.counts = {
      confirmed: nextAnalysis.items.filter((i) => i.label === "confirmed").length,
      unclear: nextAnalysis.items.filter((i) => i.label === "unclear").length,
      missing: nextAnalysis.items.filter((i) => i.label === "missing").length,
      conflicting: nextAnalysis.items.filter((i) => i.label === "conflicting").length,
      total: nextAnalysis.items.length,
    };
    nextAnalysis.projectBrief = buildBriefSummary(
      nextAnalysis.items,
      allSources.map((s) => s.text).join(" ")
    );
    nextAnalysis.questions = buildQuestions(nextAnalysis.items);
    nextAnalysis.checklist = buildChecklist(nextAnalysis.items);
  }

  const prevByField = new Map(
    (briefState.currentAnalysis?.items ?? []).map((item) => [item.fieldId, item])
  );

  const events = [];
  for (const nextItem of nextAnalysis.items) {
    const prevItem = prevByField.get(nextItem.fieldId);
    if (!prevItem) {
      if (nextItem.label !== "missing") {
        events.push({
          changeId: createId("chg"),
          fieldId: nextItem.fieldId,
          changeType: "added",
          beforeLabel: null,
          afterLabel: nextItem.label,
          beforeValue: null,
          afterValue: nextItem.value,
          oldEvidence: [],
          newEvidence: nextItem.evidence,
          summary: `${getFieldDefinition(nextItem.fieldId)?.label ?? nextItem.fieldId} added as ${nextItem.label}.`,
        });
      }
      continue;
    }

    if (
      prevItem.label === nextItem.label &&
      prevItem.value === nextItem.value
    ) {
      continue;
    }

    let changeType = "updated";
    if (prevItem.label !== "confirmed" && nextItem.label === "confirmed") {
      changeType =
        prevItem.label === "conflicting" ? "conflict_resolved" : "resolved";
    } else if (nextItem.label === "conflicting") {
      changeType = "became_conflicting";
    } else if (nextItem.label === "missing" && prevItem.label !== "missing") {
      changeType = "removed";
    }

    events.push({
      changeId: createId("chg"),
      fieldId: nextItem.fieldId,
      changeType,
      beforeLabel: prevItem.label,
      afterLabel: nextItem.label,
      beforeValue: prevItem.value,
      afterValue: nextItem.value,
      oldEvidence: prevItem.evidence,
      newEvidence: nextItem.evidence,
      summary: `${getFieldDefinition(nextItem.fieldId)?.label ?? nextItem.fieldId} changed from ${prevItem.label} to ${nextItem.label}.`,
    });
  }

  const changeList = {
    fromVersion: briefState.version ?? 1,
    toVersion: nextVersion,
    events,
  };

  return {
    reply: replyRecord,
    analysis: nextAnalysis,
    changeList,
  };
}
