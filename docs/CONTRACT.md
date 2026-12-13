# TrueBrief Shared Data Contract - V1

## 1. Language and runtime

- Application and backend logic use JavaScript ES Modules.
- UI uses JavaScript and JSX.
- Zod validates runtime data.
- No TypeScript files are used.

## 2. Requirement fields

Every analysis classifies all 13 fields exactly once:

1. projectType
2. pagesAndScope
3. features
4. contentAndAssets
5. designDirection
6. deadline
7. budget
8. technologyAndHosting
9. responsibilities
10. definitionOfDone
11. revisionPolicy
12. targetAudience
13. supportAndMaintenance

## 3. SourceSegment

Each original request and each client reply is a separate source.

Fields:
- sourceId
- sourceType: original | reply
- sequence
- text
- acceptedForAnalysis

Original source text is immutable.
Offsets use JavaScript string indices (UTF-16 code units).
Evidence positions use start-inclusive, end-exclusive ranges.

## 4. Candidate

A Candidate is a detector proposal, not a confirmed requirement.

Fields:
- candidateId
- fieldId
- proposedValue
- kind: concrete | vague | hedge
- sourceId
- quote
- start
- end
- detectorId
- origin: rules | ai

Rule candidates must contain positions.
AI candidates may initially have null positions.
AI candidates must be verified before use.

## 5. Evidence

Evidence must contain:
- evidenceId
- sourceId
- quote
- start
- end
- extractedValue
- origin
- verified: true

The exact source substring must equal the quote.
Only verified evidence can support Confirmed.

## 6. Requirement labels

### Confirmed
- A concrete value is available.
- At least one verified quote supports it.
- Multi-value fields (pagesAndScope, features, contentAndAssets, responsibilities,
  technologyAndHosting, designDirection) list every distinct value, joined
  with ", ", with every quote kept.

### Unclear
- The client mentioned the field but wording is vague or hedged, or
- a single-value field received different values inside ONE message, or
- only a verified AI suggestion supports the field (source "ai_verified").
- A verified quote is required.
- No confirmed value is assigned.

### Missing
- No supported information exists.
- No value or evidence is assigned.

### Conflicting
- A single-value field received different verified values from DIFFERENT
  sources (the original request and an accepted reply), or
- a verified AI suggestion disagrees with a rules-Confirmed single value.
- At least two different verified values are required.
- The system must not silently choose one value.

### Statements that are not requirements
- Concrete values inside a question (a sentence ending with "?") are ignored.
- Negated values ("No login is needed", "without a blog") are ignored;
  limits such as "no later than" and "not more than" still count.
- Technology the client wants to leave ("migrate from X") is ignored.

### Item source
Each item has source: rules | ai_verified | mixed (default rules).

## 7. AnalysisResult

Contains:
- analysisId
- briefId
- version
- sourceSegments
- items
- counts
- projectBrief
- checklist
- questions
- rejectedCandidateCount
- processingMode (rules_only | ai_assisted | rules_fallback)
- usedAI
- aiUsed (equals usedAI)
- aiAccepted (verified AI suggestions)
- aiRejected (AI suggestions that failed validation or verification)
- fallbackReason (null or missing_key | timeout | network_error |
  quota_exceeded | invalid_json | schema_mismatch | ai_error)
- warnings

AI may only suggest. Every AI quote is located and verified by our code;
positions never come from the AI. AI never makes a field Confirmed by itself.

All 13 fields must be represented exactly once.
Counts must match the items.
Maximum 10 clarification questions are returned.

## 8. Checklist

Each item has:
- itemId
- fieldId
- text
- group: deliverable | resolve_before_start
- checked
- evidence

The brief and deliverables must not present unconfirmed information as agreed facts.

## 9. Clarification questions

Each question has:
- questionId
- fieldId
- text
- score
- priority
- unresolvedStatus
- evidence

Priority scoring:

score = field weight * status multiplier

- Conflicting: 1.5
- Missing: 1.0
- Unclear: 0.8

High >= 8
Medium >= 5 and < 8
Low < 5

## 10. Reply rules

- Replies remain separate from the original request.
- Each reply has its own sourceId.
- A reply must be explicitly matched to a question or field.
- Linking a reply to a clarification question only preselects its requirement field; it never auto-accepts the reply.
- User confirmation is required before a reply is accepted.
- Accepting a reply for field X re-analyses only field X; every other field
  stays exactly as it was.
- A different value from an accepted reply than the original request makes a
  single-value field Conflicting until resolved.

## 11. Change tracking

Change event types:
- added
- updated
- resolved
- became_conflicting
- conflict_resolved
- removed

Field-level comparisons determine events.
jsdiff is used for textual brief comparison, not for deciding requirement labels.

## 12. Privacy and processing

- No server database is required for the core workflow.
- Browser storage is optional and user-controlled.
- Rules-only analysis must work without an AI provider.
- AI suggestions never assign labels or bypass verification.
- Gemini credentials must stay server-side.