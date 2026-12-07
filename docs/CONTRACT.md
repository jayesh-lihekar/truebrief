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

### Unclear
- The client mentioned the field but wording is vague or hedged.
- A verified quote is required.
- No confirmed value is assigned.

### Missing
- No supported information exists.
- No value or evidence is assigned.

### Conflicting
- V1 supports conflicting numeric, date, and monetary values.
- At least two different verified values are required.
- The system must not silently choose one value.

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
- processingMode
- usedAI
- warnings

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
- Accepted replies trigger re-analysis.
- Contradictory numeric, date, or monetary values remain Conflicting until resolved.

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