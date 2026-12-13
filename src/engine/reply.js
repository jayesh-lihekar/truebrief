import { randomUUID } from "node:crypto";

import { normaliseSource, normaliseSources } from "./normalise.js";
import { runAllDetectorsForSources } from "./detectors/index.js";
import { verifyCandidates } from "./verify.js";
import { analyzeSources, domainDetectors } from "./analyze.js";
import { classifyChange } from "./changeTypes.js";
import { labelVerifiedCandidates } from "./label.js";
import { generateProjectBrief } from "./generate/brief.js";
import { generateChecklist } from "./generate/checklist.js";
import { generateQuestions } from "./generate/questions.js";

import {
  AnalysisResultSchema,
  ReplyInputSchema,
  ReplyRecordSchema,
  ReplyResponseSchema,
  ChangeListSchema,
  BriefStateSchema,
  ReplyMatchConfirmationSchema,
} from "../shared/schemas.js";

export class ReplyProcessingError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = "ReplyProcessingError";
    this.statusCode = statusCode;
  }
}

function createId(prefix) {
  return `${prefix}-${randomUUID()}`;
}

function normalizeValue(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function inferReplyField(replyText, sourceId, sequence) {
  const source = normaliseSource({
    sourceId,
    sourceType: "reply",
    sequence,
    text: replyText,
    acceptedForAnalysis: true,
  });

  const candidates = runAllDetectorsForSources([source]);
  const verification = verifyCandidates(candidates, [source]);

  const fields = [
    ...new Set(
      verification.verified.map(
        ({ candidate }) => candidate.fieldId
      )
    ),
  ];

  return fields.length === 1 ? fields[0] : null;
}

function buildChangeList(previousAnalysis, nextAnalysis, onlyFieldId = null) {
  const previousByField = new Map(
    previousAnalysis.items.map((item) => [item.fieldId, item])
  );

  const events = [];

  for (const after of nextAnalysis.items) {
    const before = previousByField.get(after.fieldId);

    if (!before) continue;
    if (onlyFieldId && after.fieldId !== onlyFieldId) continue;

    const changeType = classifyChange(before, after);

    if (!changeType) continue;

    events.push({
      changeId: createId("change"),
      fieldId: after.fieldId,
      changeType,
      beforeLabel: before.label,
      afterLabel: after.label,
      beforeValue: before.value,
      afterValue: after.value,
      oldEvidence: before.evidence,
      newEvidence: after.evidence,
      summary:
        `${after.fieldId}: ${before.label} -> ${after.label}. ` +
        `Change type: ${changeType}.`,
    });
  }

  return ChangeListSchema.parse({
    fromVersion: previousAnalysis.version,
    toVersion: nextAnalysis.version,
    events,
  });
}

export function processReply(input) {
  const inputResult = ReplyInputSchema.safeParse(input);

  if (!inputResult.success) {
    throw new ReplyProcessingError(
      `Invalid reply input: ${inputResult.error.message}`,
      400
    );
  }

  const { briefState, newReply } = inputResult.data;

  if (
    briefState.currentAnalysis.briefId !== briefState.briefId ||
    briefState.currentAnalysis.version !== briefState.version
  ) {
    throw new ReplyProcessingError(
      "Brief state and current analysis versions do not match.",
      409
    );
  }

  const originalRequest = briefState.originalRequest;
  const analysisOriginal =
    briefState.currentAnalysis.sourceSegments.find(
      (source) => source.sourceType === "original"
    );

  if (
    !analysisOriginal ||
    originalRequest.sourceType !== "original" ||
    originalRequest.sourceId !== analysisOriginal.sourceId ||
    originalRequest.text !== analysisOriginal.text
  ) {
    throw new ReplyProcessingError(
      "Original request does not match the current analysis source.",
      409
    );
  }

  const sourceId = createId("source-reply");
  const replyId = createId("reply");
  let matchedFieldId = null;

  if (newReply.questionId) {
    const matchedQuestion =
      briefState.currentAnalysis.questions.find(
        (question) => question.questionId === newReply.questionId
      );

    if (!matchedQuestion) {
      throw new ReplyProcessingError(
        "The supplied questionId does not exist in the current analysis.",
        400
      );
    }

    const inferredFieldId = inferReplyField(
      newReply.text,
      sourceId,
      briefState.replies.length + 1
    );

    if (
      inferredFieldId &&
      inferredFieldId !== matchedQuestion.fieldId
    ) {
      throw new ReplyProcessingError(
        `This reply appears to answer "${inferredFieldId}", but the linked question belongs to "${matchedQuestion.fieldId}".`,
        400
      );
    }

    // A linked question identifies the field; it does not count as user approval.
    matchedFieldId = matchedQuestion.fieldId;
  } else {
    matchedFieldId = inferReplyField(
      newReply.text,
      sourceId,
      briefState.replies.length + 1
    );
  }

  const reply = ReplyRecordSchema.parse({
    replyId,
    sourceId,
    text: newReply.text,
    questionId: newReply.questionId ?? null,
    matchedFieldId,
    matchConfirmed: false,
    status: "pending_confirmation",
  });

  // Submission records the reply only. Requirements are recalculated after explicit acceptance.
  const nextVersion = briefState.version + 1;
  const analysis = {
    ...briefState.currentAnalysis,
    analysisId: createId("analysis"),
    version: nextVersion,
  };

  const changeList = ChangeListSchema.parse({
    fromVersion: briefState.version,
    toVersion: nextVersion,
    events: [],
  });

  return ReplyResponseSchema.parse({
    reply,
    analysis,
    changeList,
  });
}

// Rebuild the analysis from the original request and all recorded replies.
// Only replies whose status is "accepted" are included as accepted sources.
function buildSourcesFromReplyHistory(originalRequest, replies) {
  return [
    {
      ...originalRequest,
      sourceType: "original",
      sequence: 0,
      acceptedForAnalysis: true,
    },
    ...replies.map((entry, index) => ({
      sourceId: entry.sourceId,
      sourceType: "reply",
      sequence: index + 1,
      text: entry.text,
      acceptedForAnalysis: entry.status === "accepted",
    })),
  ];
}

export function confirmReplyMatch(input) {
  const briefStateResult = BriefStateSchema.safeParse(input?.briefState);

  if (!briefStateResult.success) {
    throw new ReplyProcessingError(
      `Invalid brief state: ${briefStateResult.error.message}`,
      400
    );
  }

  const confirmationResult = ReplyMatchConfirmationSchema.safeParse(input);

  if (!confirmationResult.success) {
    throw new ReplyProcessingError(
      `Invalid reply confirmation: ${confirmationResult.error.message}`,
      400
    );
  }

  const briefState = briefStateResult.data;
  const confirmation = confirmationResult.data;

  if (confirmation.briefId !== briefState.briefId) {
    throw new ReplyProcessingError(
      "Confirmation briefId does not match the supplied brief state.",
      409
    );
  }

  const replyIndex = briefState.replies.findIndex(
    (entry) => entry.replyId === confirmation.replyId
  );

  if (replyIndex === -1) {
    throw new ReplyProcessingError(
      "Reply was not found in this brief.",
      404
    );
  }

  const existingReply = briefState.replies[replyIndex];

  if (existingReply.status !== "pending_confirmation") {
    throw new ReplyProcessingError(
      "Only pending replies can be accepted or rejected.",
      409
    );
  }

  if (confirmation.confirmed) {
    const inferredFieldId = inferReplyField(
      existingReply.text,
      existingReply.sourceId,
      replyIndex + 1
    );

    if (
      inferredFieldId &&
      inferredFieldId !== confirmation.matchedFieldId
    ) {
      throw new ReplyProcessingError(
        `The reply appears to belong to "${inferredFieldId}", not "${confirmation.matchedFieldId}".`,
        400
      );
    }

    if (existingReply.questionId) {
      const linkedQuestion = briefState.currentAnalysis.questions.find(
        (question) => question.questionId === existingReply.questionId
      );

      if (
        linkedQuestion &&
        linkedQuestion.fieldId !== confirmation.matchedFieldId
      ) {
        throw new ReplyProcessingError(
          "The confirmed field does not match the linked clarification question.",
          400
        );
      }
    }
  }

  const updatedReply = ReplyRecordSchema.parse({
    ...existingReply,
    matchedFieldId: confirmation.matchedFieldId,
    matchConfirmed: confirmation.confirmed,
    status: confirmation.confirmed ? "accepted" : "rejected",
  });

  const nextReplies = [...briefState.replies];
  nextReplies[replyIndex] = updatedReply;

  const nextVersion = briefState.version + 1;
  let analysis;
  let changeList;

  if (confirmation.confirmed) {
    const sources = buildSourcesFromReplyHistory(
      briefState.originalRequest,
      nextReplies
    );

    const normalizedSources = normaliseSources(sources);
    const fieldId = confirmation.matchedFieldId;

    const fullAnalysis = analyzeSources(normalizedSources, {
      analysisId: createId("analysis"),
      briefId: briefState.briefId,
      version: nextVersion,
    });

    // Recompute only the confirmed field, from the original request and the
    // accepted replies that were confirmed for that same field.
    const fieldReplySourceIds = new Set(
      nextReplies
        .filter(
          (entry) =>
            entry.status === "accepted" && entry.matchedFieldId === fieldId
        )
        .map((entry) => entry.sourceId)
    );
    const fieldSources = normalizedSources.filter(
      (source) =>
        source.sourceType === "original" ||
        fieldReplySourceIds.has(source.sourceId)
    );
    const fieldCandidates = runAllDetectorsForSources(fieldSources, {
      extraDetectors: domainDetectors(fullAnalysis.domain),
    }).filter(
      (candidate) => candidate.fieldId === fieldId
    );
    const fieldVerification = verifyCandidates(fieldCandidates, fieldSources);
    const fieldItem = labelVerifiedCandidates(
      fieldVerification.verified
    ).find((item) => item.fieldId === fieldId);

    // Every other field stays exactly as it was before this decision.
    const items = briefState.currentAnalysis.items.map((item) =>
      item.fieldId === fieldId ? fieldItem : item
    );

    const counts = {
      confirmed: 0,
      unclear: 0,
      missing: 0,
      conflicting: 0,
      total: items.length,
    };
    for (const item of items) counts[item.label] += 1;

    analysis = AnalysisResultSchema.parse({
      ...fullAnalysis,
      items,
      counts,
      projectBrief: generateProjectBrief(items),
      checklist: generateChecklist(items),
      questions: generateQuestions(items, fullAnalysis.domain),
    });

    changeList = buildChangeList(
      briefState.currentAnalysis,
      analysis,
      fieldId
    );
  } else {
    // Rejection changes the reply record, not the accepted requirements.
    analysis = {
      ...briefState.currentAnalysis,
      analysisId: createId("analysis"),
      version: nextVersion,
    };

    changeList = ChangeListSchema.parse({
      fromVersion: briefState.version,
      toVersion: nextVersion,
      events: [],
    });
  }

  return ReplyResponseSchema.parse({
    reply: updatedReply,
    analysis,
    changeList,
  });
}
