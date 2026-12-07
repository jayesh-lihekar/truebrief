# TrueBrief — Round 2 Submission Answers

This is the copy-ready answer sheet for the Round 2 competition form. It is based on the current repository, implemented application behavior, automated test evidence, Netlify deployment information provided by the project owner, and the original Round 1 proposal.

**Important:** Only submit the product and PDF URLs after testing them in a private/incognito browser. The project owner reports that Netlify visibility is now Public and the production branch is `main`; the final anonymous test still needs to be performed by the submitter.

---

## YOUR PRODUCT

### 1. Link to the functioning project

https://truebrief.netlify.app

The project owner reports that Netlify project visibility has been changed to Public and the production branch is `main`. Verify the URL in a private/incognito window before submission.

### 2. Source-code repository

https://github.com/jayesh-lihekar/truebrief

The GitHub repository is Public.

### 3. Google Drive link to the updated project PDF

**PENDING — upload `TrueBrief_Round2_Updated_Project_Report.pdf` to Google Drive, set General access to "Anyone with the link" and role to "Viewer", test it in a private/incognito window, and replace this line with the share URL.**

---

## WHAT YOU BUILT

### 4. The list of features you completed

Copy one line per feature:

Accepts a client project request as text, with a maximum input length of 3,000 characters.
Extracts request details into predefined requirement fields.
Classifies requirements as confirmed, unclear, missing, or conflicting.
Generates a structured project brief from the submitted request.
Generates a deliverables checklist and a resolve-before-start list.
Generates clarification questions with priority information.
Highlights verified evidence ranges in the original request and allows navigation to the supporting text.
Displays requirement status summaries and navigation to filtered requirement lists.
Supports Light and Dark themes and retains the selected theme in browser storage.
Saves and retrieves briefs in the current browser.
Allows a user to submit a client reply and optionally link it to an existing clarification question.
Keeps every submitted client reply pending until the user explicitly accepts or rejects it.
Re-runs analysis and records requirement change events only after explicit acceptance of a reply.
Rejects a pending reply without changing the previously accepted requirements.

### 5. Technology and implementation details

TrueBrief is built with Next.js 16, React 19, JavaScript/JSX, and Tailwind CSS 4. The frontend sends requests to Next.js API route handlers for health checks, request analysis, reply submission, and reply confirmation. Zod schemas validate structured inputs and outputs. The active analysis engine is rules-based: requirement-specific detectors identify information in predefined fields, normalization and verification logic check the extracted data and evidence ranges, and generation modules produce the brief, deliverables, unresolved items, and clarification questions. Evidence offsets are validated against the original request so invalid ranges are not shown as supporting evidence.

The client-reply workflow is designed to prevent silent requirement changes. A submitted reply remains pending even when linked to a clarification question; the link only preselects the associated field. The confirmation endpoint processes an explicit accept/reject decision. Acceptance triggers re-analysis and requirement change events, while rejection preserves the previous accepted requirements.

Saved briefs and theme preference currently use browser local storage; there is no shared server-side database in this release. Quality checks use Vitest, Playwright with Chromium, and a GitHub Actions workflow covering lint, unit/API tests, production build, Chromium installation, and browser E2E tests. The application is deployed on Netlify.

**AI disclosure:** No AI/LLM provider is connected to the active Round 2 analysis pipeline. The current analysis is rules-based; Ollama and Gemini are not live model integrations in the deployed MVP.

### 6. What changed from your original proposal, and why?

The core problem and product direction have not changed: TrueBrief still aims to turn incomplete or ambiguous project information into a structured, evidence-linked brief, expose uncertainty, and support clarification before work begins.

The Round 1 proposal described a source-agnostic system that could accept text, voice, documents, email, and meeting notes through input adapters. It proposed a Next.js/React/TypeScript/Tailwind frontend, a Python/FastAPI backend, Ollama with an optional Gemini fallback, Pydantic validation, a PostgreSQL data layer using SQLAlchemy/Alembic, and an adaptive clarification loop.

For Round 2, we narrowed the implementation to a working text-first MVP. We kept Next.js and React but implemented the backend through Next.js API routes rather than a separate FastAPI service. The delivered code uses JavaScript/JSX and Zod, a rules-based analysis engine, and browser local storage rather than the proposed PostgreSQL database. We did not connect an LLM provider and did not complete voice, document, email, or meeting-note ingestion.

This was a deliberate scope decision: we prioritized a deployable, deterministic, testable core workflow, including evidence navigation and explicit client-reply approval, instead of presenting unimplemented integrations as finished features. The broader source-agnostic and AI-assisted direction remains the planned next stage.

### 7. What does NOT work yet?

- The active analysis pipeline is rules-based; no Ollama, Gemini, or other AI model is connected.
- Voice, PDF/DOCX document, email, and meeting-note ingestion are not implemented.
- Saved briefs are stored in browser local storage and do not synchronize across devices or users.
- Reply history is currently held in the ReplyPanel component state; full reply-history restoration after a page refresh is not implemented.
- There is no shared server-side database or multi-user collaborative workspace/client portal.
- A complete adaptive question-selection system that dynamically ranks unresolved questions by impact on scope, timeline, and budget is not implemented.
- Individual requirement editing and full synchronization of edits with saved analysis and all dashboard summaries remain unfinished.

---

## YOUR THREE IMPROVEMENTS FOR ROUND 3

These are exactly three substantial proposed commitments. The team should submit them only if it is prepared to deliver these same three improvements in Round 3.

### Improvement 1 — Document ingestion with source evidence

Add PDF and DOCX input adapters so users can upload a project document instead of manually copying its text. Convert extracted content into the same normalized request format used by the current text workflow and preserve page/paragraph references so each requirement can be traced back to its source. This gives freelancers and small agencies a practical second input channel while keeping the existing evidence-linked brief engine.

### Improvement 2 — Evidence-grounded AI requirement extraction

Integrate a local Ollama language model for structured requirement extraction, with an optional external provider only when explicitly configured and disclosed. Validate model output against the existing Zod schemas and evidence-checking layer. Model-generated assumptions must stay marked as uncertain until a user reviews the source evidence and confirms them. This improves natural-language understanding without sacrificing traceability or human oversight.

### Improvement 3 — Persistent adaptive clarification and versioned reply workflow

Add durable server-side storage for saved briefs and reply history, brief versions, and an auditable change timeline. Make clarification questions adaptive and rank unresolved items by likely impact on scope, timeline, and budget. After each client reply, update the brief only after explicit approval and select the next most useful clarification question. This gives users continuity across sessions and a clear record of what changed and why.

---

## FINAL CONFIRMATION

The following statements must be checked by the actual submitter only after they are true. Do not pre-check them just because the project is deployed.

- [ ] I opened the live product and the Google Drive PDF link in a private/incognito window and confirmed that both work without signing in.
- [x] The source-code repository is Public.
- [ ] The Google Drive link to the updated PDF is set to "Anyone with the link" as Viewer.
- [ ] The features listed above are finished and working in the live product.
- [ ] Only the team leader/authorized submitter has submitted this form once for the whole team.

### Declaration

The project owner/submitter must personally confirm the following declaration before ticking the form:

- [ ] This product is our team's own work, and I understand that plagiarised, misrepresented, or unverifiable submissions will be disqualified.

---

## Internal release checklist (not part of the form)

- [ ] Open https://truebrief.netlify.app in a private/incognito browser without signing in.
- [ ] Run a representative analysis on the live site and inspect the brief, statuses, evidence, deliverables, and questions.
- [ ] Test a client reply linked to a clarification question and confirm it stays pending until explicit acceptance.
- [ ] Test explicit rejection and ensure accepted requirements remain unchanged.
- [ ] Test theme switching and the 3,000-character input limit.
- [ ] Upload the updated report PDF to Google Drive and set Anyone with the link — Viewer.
- [ ] Test the Drive PDF URL in a private/incognito browser.
- [ ] Replace the PDF placeholder above with the final Drive URL.
- [ ] Confirm the production deploy is built from `main`.
- [ ] Re-check every submission link immediately before submission.
