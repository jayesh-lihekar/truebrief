export const MAX_INPUT_CHARS = 3000;

export const REQUIREMENT_LABELS = Object.freeze([
  "confirmed",
  "unclear",
  "missing",
  "conflicting",
]);

// Backward compatibility with existing frontend imports.
export const LABELS = REQUIREMENT_LABELS;

export const SOURCE_TYPES = Object.freeze([
  "original",
  "reply",
]);

export const CANDIDATE_KINDS = Object.freeze([
  "concrete",
  "vague",
  "hedge",
]);

export const CANDIDATE_ORIGINS = Object.freeze([
  "rules",
  "ai",
]);

export const PROCESSING_MODES = Object.freeze([
  "rules_only",
  "ai_assisted",
  "rules_fallback",
]);

// Where a requirement item's label came from.
export const ITEM_SOURCES = Object.freeze([
  "rules",
  "ai_verified",
  "mixed",
]);

// Why an AI-assisted analysis fell back to rules-only.
export const AI_FALLBACK_REASONS = Object.freeze([
  "missing_key",
  "timeout",
  "network_error",
  "quota_exceeded",
  "invalid_json",
  "schema_mismatch",
  "ai_error",
]);

export const CHECKLIST_GROUPS = Object.freeze([
  "deliverable",
  "resolve_before_start",
]);

export const QUESTION_PRIORITIES = Object.freeze([
  "high",
  "medium",
  "low",
]);

export const REPLY_STATUSES = Object.freeze([
  "pending_confirmation",
  "accepted",
  "rejected",
]);

export const CHANGE_TYPES = Object.freeze([
  "added",
  "updated",
  "resolved",
  "became_conflicting",
  "conflict_resolved",
  "removed",
]);

export const FIELD_IDS = Object.freeze([
  "projectType",
  "pagesAndScope",
  "features",
  "contentAndAssets",
  "designDirection",
  "deadline",
  "budget",
  "technologyAndHosting",
  "responsibilities",
  "definitionOfDone",
  "revisionPolicy",
  "targetAudience",
  "supportAndMaintenance",
]);

export const STATUS_MULTIPLIERS = Object.freeze({
  conflicting: 1.5,
  missing: 1.0,
  unclear: 0.8,
});

export const QUESTION_PRIORITY_THRESHOLDS = Object.freeze({
  high: 8,
  medium: 5,
});