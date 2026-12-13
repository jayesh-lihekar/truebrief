import { randomUUID } from "node:crypto";

import { normaliseSource, normaliseSources } from "./normalise.js";
import { runAllDetectorsForSources } from "./detectors/index.js";
import { verifyCandidates } from "./verify.js";
import { analyzeSources, domainDetectors } from "./analyze.js";
import { classifyChange } from "./changeTypes.js";
import { textInputMessage } from "../shared/input-errors.js";
import { FIELD_DEFINITIONS } from "./data/fields.js";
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

// Every field a reply talks about, in brief order.
function inferReplyFields(replyText, sourceId, sequence) {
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

  return FIELD_ORDER.filter((fieldId) => fields.includes(fieldId));
}

const FIELD_ORDER = FIELD_DEFINITIONS.map((field) => field.id);

// A linked question names the field. A reply may also mention other
// fields ("Yes, and the budget is 40k"); it only conflicts when it talks
// about other fields and not the asked one at all.
function linkedFieldMismatch(fields, fieldId) {
  return fields.length > 0 && !fields.includes(fieldId) ? fields[0] : null;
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
      textInputMessage(input?.newReply?.text, "Please paste the client's reply before submitting.") ??
        "The reply could not be processed. Please refresh and try again.",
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

    const inferredFieldId = linkedFieldMismatch(
      inferReplyFields(newReply.text, sourceId, briefState.replies.length + 1),
      matchedQuestion.fieldId
    );

    if (inferredFieldId) {
      throw new ReplyProcessingError(
        `This reply appears to answer "${inferredFieldId}", but the linked question belongs to "${matchedQuestion.fieldId}".`,
        400
      );
    }

    // A linked question identifies the field; it does not count as user approval.
    matchedFieldId = matchedQuestion.fieldId;
  } else {
    matchedFieldId =
      inferReplyFields(newReply.text, sourceId, briefState.replies.length + 1)[0] ?? null;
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
      "This brief could not be read. Please refresh and try again.",
      400
    );
  }

  const confirmationResult = ReplyMatchConfirmationSchema.safeParse(input);

  if (!confirmationResult.success) {
    throw new ReplyProcessingError(
      confirmationResult.error.issues.some((issue) => issue.path[0] === "matchedFieldId")
        ? "Choose the requirement this reply answers before accepting it."
        : "The reply decision could not be processed. Please refresh and try again.",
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
    const inferredFieldId = linkedFieldMismatch(
      inferReplyFields(existingReply.text, existingReply.sourceId, replyIndex + 1),
      confirmation.matchedFieldId
    );

    if (inferredFieldId) {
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

    const fullAnalysis = analyzeSources(normalizedSources, {
      analysisId: createId("analysis"),
      briefId: briefState.briefId,
      version: nextVersion,
    });

    // The whole conversation (request and every accepted reply) is read
    // again, so one reply can answer several fields at once. Each changed
    // field is listed in the change list for the user to see.
    analysis = AnalysisResultSchema.parse(fullAnalysis);

    changeList = buildChangeList(briefState.currentAnalysis, analysis);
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
