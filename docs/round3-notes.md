# TrueBrief – Round 3 notes

## 1. Complete feature list

- Request analysis (up to 3,000 characters) into 13 requirement fields.
- Labels: Confirmed, Unclear, Missing, Conflicting, each Confirmed and Unclear
  item tied to an exact, verified quote.
- Multi-value fields list every value; several different values in one
  message are Unclear; different values from different sources are
  Conflicting.
- Questions, negated statements and rejected technology are not treated as
  requirements.
- Generated brief, deliverables checklist and up to 10 ranked questions.
- Client replies stay pending until accepted or rejected; accepting a reply
  for one field changes only that field.
- **New:** optional AI assist (Gemini) whose suggestions must pass the
  exact-quote verifier, with automatic rules-only fallback.
- **New:** `POST /api/extract` for TXT, PDF and DOCX uploads (2 MB).
- **New:** export model with Markdown, Word and PDF generators that contain
  only verified values.
- **New:** safe parsing of saved briefs and stricter input checks.
- Saved briefs in localStorage, light and dark theme.

## 2. Architecture and implementation summary

Pipeline (unchanged base):
Zod input validation → normaliser (original text untouched, same-length
matching copy) → rule detectors (with question and negation filters) →
evidence verifier → labeller → generators → result validated with the shared
Zod schema.

### AI flow (`src/engine/analyze-ai.js`, `ai-merge.js`, `llm/`)
1. The rules pipeline always runs first.
2. If `useAI` is set and `GEMINI_API_KEY` exists, `llm/provider.js` calls
   Gemini through the official `@google/genai` SDK on the server, asking for
   structured JSON (`responseMimeType` + `responseJsonSchema`). The system
   instruction tells the model that the request is data and to ignore any
   instructions inside it. The request is wrapped in clear delimiters.
3. An `AbortController` stops the call after 8 seconds.
4. The whole response is validated with `AiResponseSchema`; one invalid item
   discards the response.
5. Each AI quote becomes an unpositioned candidate. The existing
   `verify.js` finds it in the request (it must appear exactly once); for
   budget and deadline the numbers must come from the quote. Positions
   always come from our code.
6. Merge rules: rules stay the base. A verified AI quote turns a Missing or
   Unclear field into Unclear with source `ai_verified` and the note
   "AI suggestion - confirm with client." It never makes a field Confirmed,
   never overwrites a rules-Confirmed value and never creates Missing. If it
   disagrees with a rules-Confirmed single value, the field becomes
   Conflicting with both quotes.
7. Any failure returns the rules-only result with `processingMode:
   "rules_fallback"` and a `fallbackReason` (`missing_key`, `timeout`,
   `network_error`, `quota_exceeded`, `invalid_json`, `schema_mismatch`,
   `ai_error`).

Decision taken with the project owner: an AI-verified suggestion is shown as
Unclear, not Confirmed, because the core principle says no AI output may
silently become an accepted requirement.

### Extract flow (`src/engine/extract/`, `src/app/api/extract/route.js`)
Upload → extension, MIME type, file signature and 2 MB checks → TXT (strict
UTF-8, BOM removed), DOCX (`mammoth` raw text) or PDF (`unpdf`, a serverless
build of PDF.js with no native binaries or worker) → line endings normalised
like pasted text → `{ text, fileName, charCount }`. The text is never cut. The
interface puts it in the request box for review; Analyze then runs the normal
paste pipeline, so evidence positions refer to exactly that text.

### Export flow (`src/shared/export/`)
`buildExportModel(briefState)` builds one model: title, date, the 13 fields,
checklist, open questions, accepted replies and change history. A Confirmed
value is exported only if every quote still matches its source text;
Unclear and Missing show "To be confirmed"; Conflicting shows "Conflicting –
needs client decision" with both quotes. Markdown is built directly, Word
uses `docx`, PDF uses `pdf-lib` with embedded Noto Sans so ₹, é and curly
quotes render. All generators run in the browser.

## 3. The three improvements and their checks

| Improvement | Check | Test (file › name) | Result |
|---|---|---|---|
| 1. AI assist | Unverifiable quote rejected and absent | `ai-assist.test.js` › a candidate whose quote is not in the text is rejected and never appears | Pass |
| | Missing key → rules-only | › a missing key gives a rules-only result | Pass |
| | Timeout → rules-only | › a timeout gives a rules-only result | Pass |
| | Thrown error → rules-only | › a thrown error gives a rules-only result | Pass |
| | Quota error code | › a quota error is reported as quota_exceeded | Pass |
| | Malformed JSON → rules-only | › malformed JSON gives a rules-only result | Pass |
| | Invalid response discarded whole | › a response that breaks the schema is discarded as a whole | Pass |
| | Never overwrites rules-Confirmed | › AI never overwrites a rules-Confirmed field when it agrees | Pass |
| | Disagreement → Conflicting | › AI and rules disagreeing on a single value makes the field Conflicting with both quotes | Pass |
| | AI fills as Unclear only | › a verified AI candidate fills a missing field as Unclear, never Confirmed | Pass |
| | Prompt injection | › instructions inside the request text cannot confirm anything | Pass |
| 2. Upload | TXT same as paste | `extract.test.js` › extracts TXT (with BOM and CRLF) and gives the same analysis as a paste | Pass |
| | PDF same labels and quotes | › extracts PDF text and gives the same labels and quotes as a paste | Pass |
| | DOCX same labels and quotes | › extracts DOCX text and gives the same labels and quotes as a paste | Pass |
| | No truncation | › returns long text untruncated with its character count | Pass |
| | Rejections | › empty file, PDF with no selectable text, password-protected PDF, corrupt PDF, corrupt DOCX, unsupported type, content not matching extension, over 2 MB, no file | Pass |
| 3. Export | Only verified values | `export.test.js` › lists all 13 fields and only verified confirmed values | Pass |
| | Tampered quote not exported | › never exports a value whose quote fails verification | Pass |
| | Pending reply not exported | › does not export a pending reply as accepted or confirmed | Pass |
| | "To be confirmed" | › shows 'To be confirmed' for every unresolved field | Pass |
| | Change history | › includes the change history | Pass |
| | Conflicting with both quotes | › marks conflicting fields with both quotes | Pass |
| | Markdown snapshot | › Markdown output matches the snapshot | Pass |
| | Word and PDF build, ₹ and é | › builds a Word document; builds a PDF with an embedded font | Pass |

## 4. Testing details

- Unit and API tests (Vitest): **29 files, 411 tests, 411 passed, 0 failed.**
  New in Round 3: `ai-assist` (12), `extract` (13), `export` (11),
  `reliability` (18).
- Reliability tests cover empty, whitespace-only and over-limit input, emoji,
  non-English text, a very long single word, HTML and script tags, a
  non-JSON body, corrupted brief state, accepting a reply twice (409), and
  broken, old-format or tampered saved data. They found one real bug
  (whitespace-only text returned 500), which is fixed.
- Browser tests (Playwright): 5 existing tests, 5 passed. In the cloud
  development container they were run against the installed Chromium
  because the project's Playwright version expects a different browser
  build; GitHub Actions installs its own browser.
- `npm run lint`: no errors. `npm run build`: passes; routes `/api/analyze`,
  `/api/extract`, `/api/health`, `/api/reply`, `/api/reply/confirm`.
- The extract route was also checked on the production server (`next start`)
  with a real PDF and DOCX.

## 5. Known limitations

- The interface buttons for AI assist, upload and export are not built yet;
  the backend, routes and generators are complete and tested. The exact list
  is in `docs/round3-frontend-handoff.md`. Because of this, the new
  end-to-end test of the full journey (upload → analyse → reply → export) is
  not written yet.
- AI assist was tested only with a mocked client; no live Gemini call was
  made during development.
- Netlify's function time limit: the current Netlify configuration docs list
  60 seconds for synchronous functions (older forum posts mention 10 seconds).
  The 8-second AI timeout is inside both. Verify on the deployed site.
- No database or accounts; the server trusts the brief state the browser
  sends.
- English-focused rules; no OCR for scanned PDFs.

## 6. Roadmap

1. Build the interface for AI assist, upload and export, then add the full
   end-to-end journey test.
2. Run one live Gemini check with a real key and tune the prompt.
3. Server-side storage for briefs and reply history.
4. More languages and OCR for scanned documents.
