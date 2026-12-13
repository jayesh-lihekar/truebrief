import { z } from "zod";

import {
  MAX_INPUT_CHARS,
  FIELD_IDS,
  REQUIREMENT_LABELS,
  SOURCE_TYPES,
  CANDIDATE_KINDS,
  CANDIDATE_ORIGINS,
  PROCESSING_MODES,
  CHECKLIST_GROUPS,
  QUESTION_PRIORITIES,
  REPLY_STATUSES,
  CHANGE_TYPES,
  ITEM_SOURCES,
  AI_FALLBACK_REASONS,
} from "./constants.js";
import { DOMAIN_IDS } from "../engine/data/domains.js";

const IdentifierSchema = z.string().min(1).max(120);

// Whitespace-only text is empty too (the normaliser rejects it as well).
const NonEmptyTextSchema = z.string()
  .min(1, "Text cannot be empty.")
  .max(MAX_INPUT_CHARS)
  .refine((value) => value.trim().length > 0, "Text cannot be empty.");

export const FieldIdSchema = z.enum(FIELD_IDS);
export const RequirementLabelSchema = z.enum(REQUIREMENT_LABELS);

export const SourceSegmentSchema = z.object({
  sourceId: IdentifierSchema,
  sourceType: z.enum(SOURCE_TYPES),
  sequence: z.number().int().nonnegative(),
  text: NonEmptyTextSchema,
  acceptedForAnalysis: z.boolean().default(true),
});

export const CandidateSchema = z.object({
  candidateId: IdentifierSchema,
  fieldId: FieldIdSchema,
  proposedValue: z.string().min(1).max(500),
  kind: z.enum(CANDIDATE_KINDS),
  sourceId: IdentifierSchema,
  quote: z.string().min(1).max(MAX_INPUT_CHARS),
  start: z.number().int().nonnegative().nullable(),
  end: z.number().int().nonnegative().nullable(),
  detectorId: IdentifierSchema,
  origin: z.enum(CANDIDATE_ORIGINS),
}).superRefine((candidate, context) => {
  if (candidate.origin === "rules") {
    if (candidate.start === null || candidate.end === null) {
      context.addIssue({
        code: "custom",
        path: ["start"],
        message: "Rule-based candidates must contain source positions.",
      });
    }
  }

  if (candidate.start !== null && candidate.end !== null) {
    if (candidate.end <= candidate.start) {
      context.addIssue({
        code: "custom",
        path: ["end"],
        message: "End position must be greater than start position.",
      });
    }
  }
});

export const EvidenceSchema = z.object({
  evidenceId: IdentifierSchema,
  candidateId: IdentifierSchema.nullable().optional(),
  sourceId: IdentifierSchema,
  quote: z.string().min(1).max(MAX_INPUT_CHARS),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
  extractedValue: z.string().min(1).max(500),
  origin: z.enum(CANDIDATE_ORIGINS),
  verified: z.literal(true),
}).superRefine((evidence, context) => {
  if (evidence.end <= evidence.start) {
    context.addIssue({
      code: "custom",
      path: ["end"],
      message: "Evidence end must be greater than start.",
    });
  }
});

export const RequirementItemSchema = z.object({
  fieldId: FieldIdSchema,
  label: RequirementLabelSchema,
  value: z.string().max(1000).nullable(),
  evidence: z.array(EvidenceSchema).default([]),
  notes: z.array(z.string().max(500)).default([]),
  source: z.enum(ITEM_SOURCES).default("rules"),
}).superRefine((item, context) => {
  if (item.label === "confirmed") {
    if (!item.value) {
      context.addIssue({
        code: "custom",
        path: ["value"],
        message: "Confirmed items require a concrete value.",
      });
    }

    if (item.evidence.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["evidence"],
        message: "Confirmed items require verified evidence.",
      });
    }
  }

  if (item.label === "unclear") {
    if (item.value !== null) {
      context.addIssue({
        code: "custom",
        path: ["value"],
        message: "Unclear items must not claim a confirmed value.",
      });
    }

    if (item.evidence.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["evidence"],
        message: "Unclear items require a supporting vague or hedged quote.",
      });
    }
  }

  if (item.label === "missing") {
    if (item.value !== null || item.evidence.length !== 0) {
      context.addIssue({
        code: "custom",
        path: ["evidence"],
        message: "Missing items cannot contain a value or evidence.",
      });
    }
  }

  if (item.label === "conflicting") {
    const distinctValues = new Set(
      item.evidence.map((entry) => entry.extractedValue.trim().toLowerCase())
    );

    if (item.value !== null) {
      context.addIssue({
        code: "custom",
        path: ["value"],
        message: "Conflicting items must not select one value automatically.",
      });
    }

    if (item.evidence.length < 2 || distinctValues.size < 2) {
      context.addIssue({
        code: "custom",
        path: ["evidence"],
        message: "Conflicting items require at least two different verified values.",
      });
    }
  }
});

export const AnalysisCountsSchema = z.object({
  confirmed: z.number().int().nonnegative(),
  unclear: z.number().int().nonnegative(),
  missing: z.number().int().nonnegative(),
  conflicting: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});

export const ChecklistItemSchema = z.object({
  itemId: IdentifierSchema,
  fieldId: FieldIdSchema.nullable(),
  text: z.string().min(1).max(1000),
  group: z.enum(CHECKLIST_GROUPS),
  checked: z.boolean().default(false),
  evidence: z.array(EvidenceSchema).default([]),
});

export const ClarificationQuestionSchema = z.object({
  questionId: IdentifierSchema,
  fieldId: FieldIdSchema,
  text: z.string().min(1).max(1000),
  score: z.number().finite().nonnegative(),
  priority: z.enum(QUESTION_PRIORITIES),
  unresolvedStatus: z.enum([
    "unclear",
    "missing",
    "conflicting",
  ]),
  evidence: z.array(EvidenceSchema).default([]),
});

export const AnalysisResultSchema = z.object({
  analysisId: IdentifierSchema,
  briefId: IdentifierSchema,
  version: z.number().int().positive(),

  sourceSegments: z.array(SourceSegmentSchema).min(1),

  items: z.array(RequirementItemSchema),

  counts: AnalysisCountsSchema,

  projectBrief: z.string().min(1),

  checklist: z.array(ChecklistItemSchema),

  questions: z.array(ClarificationQuestionSchema).max(10),

  rejectedCandidateCount: z.number().int().nonnegative(),

  processingMode: z.enum(PROCESSING_MODES),

  usedAI: z.boolean(),

  aiUsed: z.boolean().default(false),
  aiAccepted: z.number().int().nonnegative().default(0),
  aiRejected: z.number().int().nonnegative().default(0),
  fallbackReason: z.enum(AI_FALLBACK_REASONS).nullable().default(null),
  // Short technical reason from the AI provider (no keys, no request text).
  fallbackDetail: z.string().max(240).nullable().default(null),

  domain: z.enum(DOMAIN_IDS).default("website"),
  projectName: z.string().max(120).nullable().default(null),
  clientName: z.string().max(120).nullable().default(null),

  warnings: z.array(z.string().max(500)).default([]),
}).superRefine((result, context) => {
  const fieldIds = result.items.map((item) => item.fieldId);
  const uniqueFields = new Set(fieldIds);

  if (uniqueFields.size !== fieldIds.length) {
    context.addIssue({
      code: "custom",
      path: ["items"],
      message: "Each requirement field must appear only once.",
    });
  }

  if (uniqueFields.size !== FIELD_IDS.length ||
      FIELD_IDS.some((fieldId) => !uniqueFields.has(fieldId))) {
    context.addIssue({
      code: "custom",
      path: ["items"],
      message: "Analysis must classify all 13 requirement fields.",
    });
  }

  const actualCounts = {
    confirmed: result.items.filter((item) => item.label === "confirmed").length,
    unclear: result.items.filter((item) => item.label === "unclear").length,
    missing: result.items.filter((item) => item.label === "missing").length,
    conflicting: result.items.filter((item) => item.label === "conflicting").length,
    total: result.items.length,
  };

  for (const key of Object.keys(actualCounts)) {
    if (result.counts[key] !== actualCounts[key]) {
      context.addIssue({
        code: "custom",
        path: ["counts", key],
        message: `Incorrect ${key} count.`,
      });
    }
  }

  if (result.processingMode === "ai_assisted" && !result.usedAI) {
    context.addIssue({
      code: "custom",
      path: ["usedAI"],
      message: "AI-assisted mode requires usedAI to be true.",
    });
  }

  if (result.aiUsed !== result.usedAI) {
    context.addIssue({
      code: "custom",
      path: ["aiUsed"],
      message: "aiUsed must match usedAI.",
    });
  }

  if (result.aiUsed && result.fallbackReason !== null) {
    context.addIssue({
      code: "custom",
      path: ["fallbackReason"],
      message: "A successful AI analysis cannot have a fallback reason.",
    });
  }

  if (result.processingMode !== "ai_assisted" && result.usedAI) {
    context.addIssue({
      code: "custom",
      path: ["usedAI"],
      message: "Rules-only and fallback modes cannot claim successful AI usage.",
    });
  }

  const sourceMap = new Map(
    result.sourceSegments.map((source) => [source.sourceId, source])
  );

  if (sourceMap.size !== result.sourceSegments.length) {
    context.addIssue({
      code: "custom",
      path: ["sourceSegments"],
      message: "Source IDs must be unique.",
    });
  }

  const originalSources = result.sourceSegments.filter(
    (source) => source.sourceType === "original" && source.acceptedForAnalysis
  );

  if (originalSources.length !== 1) {
    context.addIssue({
      code: "custom",
      path: ["sourceSegments"],
      message: "Analysis must contain exactly one accepted original request.",
    });
  }

  function verifyEvidenceReferences(evidenceList, path) {
    evidenceList.forEach((evidence, index) => {
      const source = sourceMap.get(evidence.sourceId);

      if (!source) {
        context.addIssue({
          code: "custom",
          path: [...path, index, "sourceId"],
          message: "Evidence references an unknown source.",
        });
        return;
      }

      if (evidence.end > source.text.length) {
        context.addIssue({
          code: "custom",
          path: [...path, index, "end"],
          message: "Evidence position exceeds source length.",
        });
        return;
      }

      const actualQuote = source.text.slice(evidence.start, evidence.end);

      if (actualQuote !== evidence.quote) {
        context.addIssue({
          code: "custom",
          path: [...path, index, "quote"],
          message: "Evidence quote does not match the exact source substring.",
        });
      }
    });
  }

  result.items.forEach((item, index) => {
    verifyEvidenceReferences(item.evidence, ["items", index, "evidence"]);
  });

  result.checklist.forEach((item, index) => {
    verifyEvidenceReferences(item.evidence, ["checklist", index, "evidence"]);
  });

  result.questions.forEach((item, index) => {
    verifyEvidenceReferences(item.evidence, ["questions", index, "evidence"]);

    const requirement = result.items.find(
      (entry) => entry.fieldId === item.fieldId
    );

    if (!requirement || requirement.label === "confirmed") {
      context.addIssue({
        code: "custom",
        path: ["questions", index, "fieldId"],
        message: "Questions must refer to unresolved requirement fields.",
      });
    }

    if (requirement && requirement.label !== item.unresolvedStatus) {
      context.addIssue({
        code: "custom",
        path: ["questions", index, "unresolvedStatus"],
        message: "Question status does not match the requirement status.",
      });
    }
  });
});

export const ReplyRecordSchema = z.object({
  replyId: IdentifierSchema,
  sourceId: IdentifierSchema,
  text: NonEmptyTextSchema,
  questionId: IdentifierSchema.nullable(),
  matchedFieldId: FieldIdSchema.nullable(),
  matchConfirmed: z.boolean().default(false),
  status: z.enum(REPLY_STATUSES),
}).superRefine((reply, context) => {
  if (reply.status === "accepted") {
    if (!reply.matchConfirmed || !reply.matchedFieldId) {
      context.addIssue({
        code: "custom",
        path: ["matchConfirmed"],
        message: "A reply must have a user-confirmed field match before acceptance.",
      });
    }
  }
});

export const ChangeEventSchema = z.object({
  changeId: IdentifierSchema,
  fieldId: FieldIdSchema,
  changeType: z.enum(CHANGE_TYPES),
  beforeLabel: RequirementLabelSchema.nullable(),
  afterLabel: RequirementLabelSchema.nullable(),
  beforeValue: z.string().nullable(),
  afterValue: z.string().nullable(),
  oldEvidence: z.array(EvidenceSchema).default([]),
  newEvidence: z.array(EvidenceSchema).default([]),
  summary: z.string().min(1).max(1000),
});

export const ChangeListSchema = z.object({
  fromVersion: z.number().int().positive(),
  toVersion: z.number().int().positive(),
  events: z.array(ChangeEventSchema),
}).superRefine((changeList, context) => {
  if (changeList.toVersion <= changeList.fromVersion) {
    context.addIssue({
      code: "custom",
      path: ["toVersion"],
      message: "New version must be greater than previous version.",
    });
  }
});

export const BriefStateSchema = z.object({
  briefId: IdentifierSchema,
  version: z.number().int().positive(),
  originalRequest: SourceSegmentSchema,
  replies: z.array(ReplyRecordSchema),
  currentAnalysis: AnalysisResultSchema,
  changeHistory: z.array(ChangeListSchema).default([]),
}).superRefine((state, context) => {
  if (state.originalRequest.sourceType !== "original") {
    context.addIssue({
      code: "custom",
      path: ["originalRequest", "sourceType"],
      message: "Original request must use sourceType original.",
    });
  }

  if (state.currentAnalysis.briefId !== state.briefId) {
    context.addIssue({
      code: "custom",
      path: ["currentAnalysis", "briefId"],
      message: "Brief IDs must match.",
    });
  }

  if (state.currentAnalysis.version !== state.version) {
    context.addIssue({
      code: "custom",
      path: ["currentAnalysis", "version"],
      message: "Analysis version must match brief state version.",
    });
  }

  if (!state.currentAnalysis.sourceSegments.some(
    (source) => source.sourceId === state.originalRequest.sourceId
  )) {
    context.addIssue({
      code: "custom",
      path: ["currentAnalysis", "sourceSegments"],
      message: "Current analysis must include the original request source.",
    });
  }
});

// What the AI may return. Positions are never accepted from the AI:
// our verifier finds each quote in the request text itself.
export const AiCandidateSchema = z.object({
  fieldId: FieldIdSchema,
  quote: z.string().min(1).max(500),
  suggestedStatus: z.enum(["confirmed", "unclear"]),
  value: z.string().min(1).max(200).optional(),
  note: z.string().max(200).optional(),
}).strict();

export const AiResponseSchema = z.object({
  candidates: z.array(AiCandidateSchema).max(40),
}).strict();

export const AnalyzeInputSchema = z.object({
  requestText: NonEmptyTextSchema,
  useAI: z.boolean().default(false),
});

export const ReplyInputSchema = z.object({
  briefState: BriefStateSchema,
  newReply: z.object({
    text: NonEmptyTextSchema,
    questionId: IdentifierSchema.nullable().optional(),
  }),
});

export const ReplyMatchConfirmationSchema = z.object({
  briefId: IdentifierSchema,
  replyId: IdentifierSchema,
  matchedFieldId: FieldIdSchema.nullable(),
  confirmed: z.boolean(),
}).superRefine((confirmation, context) => {
  if (confirmation.confirmed && !confirmation.matchedFieldId) {
    context.addIssue({
      code: "custom",
      path: ["matchedFieldId"],
      message: "A field must be selected before accepting a reply.",
    });
  }
});

export const ReplyResponseSchema = z.object({
  reply: ReplyRecordSchema,
  analysis: AnalysisResultSchema,
  changeList: ChangeListSchema,
});