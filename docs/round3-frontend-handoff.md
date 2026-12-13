# Round 3 – frontend changes for Mahir

**Status: all items below are now built and tested** (AI switch and tags,
upload with drag-and-drop, Export menu, safe saved data, 15 s request
timeout, unused `fallbackAnalyzer.js` removed, full-journey e2e test in
`e2e/journey.spec.js`). The list is kept as a record of what was required.

The backend for Round 3 is complete and tested. These interface changes are
still needed. Each one uses an existing, tested backend function or route.
Client text must always be rendered as plain text (no `dangerouslySetInnerHTML`).

## 1. AI assist
- On load, call `GET /api/health`. Show an "AI assist" toggle; disable it
  (off) when `aiConfigured` is false.
- Send `useAI: true` in `analyzeRequest` (`src/lib/api/client.js`) when the
  toggle is on.
- Show a small source tag on each requirement from `item.source`:
  `rules` → "Rules", `ai_verified` → "AI-verified", `mixed` → "Rules + AI".
- When `aiUsed` is false, show "Rules-only analysis" in plain text. When
  `fallbackReason` is set, show a small notice such as "AI assist was
  unavailable; rules-only analysis was used."
- `src/components/OutputTabs.jsx:34-52` already reads `usedAI` and
  `processingMode`; keep it in step with the above.

## 2. Document upload
- Add a file button and drag-and-drop on the request input
  (`src/components/RequestInput.jsx`). Accept `.txt,.pdf,.docx`.
- POST the file as `FormData` with the field name `file` to `/api/extract`.
  Show a loading state and disable the button while extracting.
- On success put `text` into the request textarea. Do not analyse
  automatically: the user reviews it and clicks Analyze.
- If `charCount` is over 3,000, show the count and ask the user to trim the
  text. Note: the textarea currently has `maxLength`, which would cut the
  text silently; show the full text or warn before cutting.
- On error show `error` from the response (status 400/413/415/422).

## 3. Export
- Add an Export menu (Markdown, Word, PDF), disabled when there is no
  analysed brief or while an export runs.
- `buildExportModel(briefState)` from `src/shared/export/model.js`, then:
  - Markdown: `exportToMarkdown(model)` → `Blob([text], { type: "text/markdown" })`.
  - Word: `Packer.toBlob(exportToDocx(model))` (`docx` package).
  - PDF: fetch `/fonts/NotoSans-Regular.ttf` and `/fonts/NotoSans-Bold.ttf`
    as `ArrayBuffer`, then `exportToPdf(model, { regular, bold })`.
- File name: `exportFileName(model.project, model.date, "md" | "docx" | "pdf")`
  from `src/shared/export/filename.js`.

## 4. Reliability
- Read saved data with `parseSavedBriefState(raw)` from
  `src/shared/saved-brief.js` (in `src/hooks/useAnalysis.js` and
  `src/hooks/useSavedBriefs.js`); it returns null for broken, old or
  tampered data.
- Add a timeout (for example 15 s with `AbortController`) to `requestJson`
  in `src/lib/api/client.js`, and show a friendly retry message on failure.
- Disable Analyze, Upload, Accept, Reject and Export while a request is
  running. The server already rejects a second accept or reject (409).
- Check the empty states (first visit, no saved briefs, no questions, no
  change history), a phone-width screen and keyboard-only use.
- `src/lib/fallbackAnalyzer.js` is not imported anywhere and uses the old
  labelling rules; consider removing it.

## 5. End-to-end test
Once the buttons exist, extend `e2e/truebrief.spec.js` with the full
journey: paste or upload → analyse → view evidence → copy questions → add a
reply → accept it → export.
