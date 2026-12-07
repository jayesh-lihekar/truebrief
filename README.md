# TrueBrief

**Turn vague client requests into structured, evidence-checked project briefs.**

TrueBrief is a client-request intelligence application. It analyzes a client's original project request, extracts requirements, classifies their status, highlights supporting evidence, generates a project brief, and identifies information that needs clarification.

> **Project status:** Functional MVP under active development. Core analysis, reply confirmation, requirement navigation, theme switching, automated tests, and production builds have been verified. Some persistence and dashboard features remain on the roadmap.

---

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Requirement Statuses](#requirement-statuses)
4. [Change History Types](#change-history-types)
5. [Technology Stack](#technology-stack)
6. [Project Structure](#project-structure)
7. [Getting Started](#getting-started)
8. [Environment Configuration](#environment-configuration)
9. [Application Workflow](#application-workflow)
10. [API Reference](#api-reference)
11. [Storage and Persistence](#storage-and-persistence)
12. [Testing](#testing)
13. [Production Build](#production-build)
14. [Netlify Deployment](#netlify-deployment)
15. [Round 1 Scope vs Round 2 Delivery](#round-1-scope-vs-round-2-delivery)
16. [Round 2 Submission Answers](docs/ROUND-2-SUBMISSION.md)
17. [Known Limitations and Roadmap](#known-limitations-and-roadmap)

---

## Overview

A typical client project request may contain confirmed requirements, vague statements, missing information, or contradictory details.

TrueBrief helps organize that information before development begins.

The application currently provides:

- Structured requirement extraction.
- Requirement status classification.
- Generated project briefs.
- Deliverable checklists.
- Clarification questions.
- Verified evidence ranges from the original client text.
- Client reply processing and confirmation.
- Requirement change history.
- Saved briefs in the current browser.
- Light and Dark themes.

The analysis engine uses a rules-based architecture with structured validation.

**Current AI status:** No AI provider is connected to the active analysis pipeline. The API accepts the `useAI` flag, but the current engine still runs rules-only analysis and reports that AI was not used.

---

## Features

### 1. Request Analysis

- Accepts client request text.
- Supports a maximum input size of 3,000 characters.
- Extracts information into predefined requirement fields.
- Generates a structured project brief.
- Produces deliverables and clarification questions.

### 2. Requirement Classification

Requirements are classified into four statuses:

| Status | Meaning |
|---|---|
| `confirmed` | A verified requirement or value |
| `unclear` | Information needs clarification |
| `missing` | Information was not found |
| `conflicting` | Multiple values need resolution |

The dashboard provides status counts.

The four summary cards support navigation to their corresponding filtered requirement lists.

### 3. Evidence Highlighting

TrueBrief tracks evidence from the original client request.

- Only verified evidence ranges are highlighted.
- Character offsets are validated against the source text.
- Invalid evidence ranges are ignored.
- Overlapping ranges are merged for display.
- Evidence navigation can jump to the corresponding original text.

### 4. Deliverables and Questions

The analysis generates:

- Deliverables.
- Items to resolve before work begins.
- Clarification questions.
- Question priority information.

### 5. Client Reply Workflow

The reply workflow supports:

- Submitting a client reply.
- Linking a reply to an existing clarification question.
- Keeping unlinked replies pending confirmation.
- Replies linked to an existing clarification question are associated with that question's field, but remain pending until explicit user acceptance.
- Unlinked replies remain pending and require a field selection plus explicit acceptance.
- Submitting a reply never changes accepted requirements; only the confirmation endpoint can accept a reply and trigger re-analysis.
- Selecting a requirement field for a pending reply.
- Accepting or rejecting a pending reply.
- Re-running analysis after acceptance.
- Recording requirement change events.

Rejected replies do not alter accepted requirement items.

### 6. Theme Switching

The header includes a Light/Dark theme toggle.

The selected theme is stored in browser local storage using:

`truebrief-theme`

The theme preference is restored when the page is reopened.

---

## Requirement Statuses

The application uses these predefined requirement field identifiers:

| Field ID | Description |
|---|---|
| `projectType` | Project type |
| `pagesAndScope` | Pages and project scope |
| `features` | Required features |
| `contentAndAssets` | Content and supplied assets |
| `designDirection` | Visual design direction |
| `deadline` | Project deadline |
| `budget` | Project budget |
| `technologyAndHosting` | Technology and hosting |
| `responsibilities` | Client and team responsibilities |
| `definitionOfDone` | Definition of completion |
| `revisionPolicy` | Revision policy |
| `targetAudience` | Intended audience |
| `supportAndMaintenance` | Post-launch support and maintenance |

These identifiers are defined in `src/shared/constants.js`.

---

## Change History Types

TrueBrief supports six change types.

| Change type | Current classification rule |
|---|---|
| `added` | Missing becomes confirmed |
| `updated` | Confirmed value changes, or another status transition not covered by a more specific rule |
| `resolved` | Unclear becomes confirmed |
| `became_conflicting` | A non-conflicting requirement becomes conflicting |
| `conflict_resolved` | A conflicting requirement becomes non-conflicting |
| `removed` | Confirmed becomes missing |

The classification logic is implemented in:

`src/engine/changeTypes.js`

The corresponding unit tests are in:

`tests/stage1/change-types.test.js`

Note: `removed` currently describes a confirmed-to-missing status transition. It does not mean that the requirement record is physically deleted from the analysis array.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 |
| UI | React 19 |
| Language | JavaScript / JSX |
| Styling | Tailwind CSS 4 |
| Validation | Zod |
| Change classification | Custom field-level rules in `src/engine/changeTypes.js` |
| Unit and integration testing | Vitest |
| Browser E2E testing | Playwright |
| Browser automation | Chromium |
| Local saved-brief storage | Browser local storage |

Versions are maintained in `package.json` and `package-lock.json`.

---

## Project Structure

```text
truebrief/
├── e2e/
│   └── truebrief.spec.js
├── docs/
├── public/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analyze/
│   │   │   ├── health/
│   │   │   └── reply/
│   │   │       └── confirm/
│   │   ├── globals.css
│   │   ├── layout.js
│   │   └── page.js
│   ├── components/
│   │   ├── OriginalText.jsx
│   │   ├── OutputTabs.jsx
│   │   ├── ReplyPanel.jsx
│   │   ├── RequestInput.jsx
│   │   ├── RequirementList.jsx
│   │   ├── ResultsSummary.jsx
│   │   └── ThemeToggle.jsx
│   ├── engine/
│   │   ├── data/
│   │   ├── detectors/
│   │   ├── generate/
│   │   ├── llm/
│   │   ├── analyze.js
│   │   ├── changeTypes.js
│   │   ├── normalise.js
│   │   ├── reply.js
│   │   └── verify.js
│   ├── hooks/
│   │   ├── useAnalysis.js
│   │   └── useSavedBriefs.js
│   ├── lib/
│   │   ├── api/
│   │   └── storage/
│   └── shared/
│       ├── constants.js
│       ├── examples.js
│       └── schemas.js
├── tests/
│   ├── api/
│   └── stage1/
├── .env.example
├── package.json
├── playwright.config.cjs
├── vitest.config.mjs
└── README.md
```

### Main architectural responsibilities

- `src/engine/`: Analysis, detection, normalization, verification, generation, and reply processing.
- `src/engine/detectors/`: Requirement-specific detection modules.
- `src/engine/generate/`: Brief, checklist, and question generation.
- `src/shared/`: Shared constants, schemas, and examples.
- `src/components/`: User interface components.
- `src/hooks/`: Client-side analysis and saved-brief state.
- `src/lib/api/`: Frontend API client.
- `src/lib/storage/`: Browser storage helpers and saved-brief repository.
- `src/app/api/`: Next.js API routes.
- `tests/`: Vitest unit and integration tests.
- `e2e/`: Playwright browser tests.

---

## Getting Started

### Prerequisites

- Node.js and npm.
- Windows, macOS, or Linux.
- Chromium for browser E2E testing.

### 1. Clone the repository

```bash
git clone https://github.com/jayesh-lihekar/truebrief.git
cd truebrief
```


### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file to a local environment file.

Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

macOS / Linux:

```bash
cp .env.example .env.local
```

Review the configuration before enabling optional providers.

### 4. Start the development server

```bash
npm run dev
```

Open:

http://localhost:3000

---

## Environment Configuration

The current `.env.example` contains:

```env
LLM_PROVIDER=none
GEMINI_API_KEY=
MAX_INPUT_CHARS=3000
```

| Variable | Example value | Purpose |
|---|---|---|
| `LLM_PROVIDER` | `none` | Provider configuration |
| `GEMINI_API_KEY` | Empty | Gemini credential placeholder |
| `MAX_INPUT_CHARS` | `3000` | Maximum request input size |

Keep API keys and other secrets in local environment files or deployment environment settings. Do not commit real credentials.

The checked-in example uses `LLM_PROVIDER=none`.

---

## Application Workflow

The current main workflow is:

1. Enter the original client request.
2. Run analysis.
3. Review the generated project brief.
4. Review requirement statuses.
5. Open Deliverables and Questions.
6. Navigate to the original source evidence.
7. Submit a client reply.
8. Review pending replies.
9. Accept or reject a reply.
10. Review the generated change history.

Accepted replies are included when the analysis is regenerated. Rejected replies do not change accepted requirements.

---

## API Reference

The application exposes the following Next.js API routes.

### `GET /api/health`

Checks whether the API route is responding.

Successful response:

```json
{
  "ok": true
}
```

### `POST /api/analyze`

Analyzes a client request.

Request shape:

```json
{
  "requestText": "We need a website for our business.",
  "useAI": false
}
```

The request is validated using `AnalyzeInputSchema`.

Possible response categories:

- `200`: Analysis result.
- `400`: Invalid JSON or invalid input.
- `500`: Internal analysis failure.

### `POST /api/reply`

Processes a client reply against a brief state.

Request structure:

```json
{
  "briefState": {
    "briefId": "existing-brief-id",
    "version": 1
  },
  "newReply": {
    "text": "The project budget is INR 50000.",
    "questionId": null
  }
}
```

The `briefState` must contain the complete state required by the reply schema. The abbreviated object above is illustrative, not a complete valid request.

Possible responses:

- `200`: Reply successfully processed.
- `400`: Invalid reply input or question linkage.
- `409`: Brief state/version conflict.
- `500`: Internal reply processing failure.

All replies remain pending confirmation, whether linked or unlinked. A linked question preselects and locks the requirement field, but does not accept the reply automatically.

### `POST /api/reply/confirm`

Accepts or rejects a pending reply.

Request structure:

```json
{
  "briefState": "complete-validated-brief-state",
  "briefId": "existing-brief-id",
  "replyId": "existing-reply-id",
  "matchedFieldId": "budget",
  "confirmed": true
}
```

The `briefState` placeholder must be replaced with the complete state object.

For rejection, `matchedFieldId` is `null` and `confirmed` is `false`.

Possible responses:

- `200`: Reply decision processed.
- `400`: Invalid confirmation or field mismatch.
- `404`: Reply not found.
- `409`: Reply is no longer pending or brief mismatch.
- `500`: Internal confirmation failure.

---

## Storage and Persistence

### Saved briefs

Saved briefs are currently stored in browser local storage.

Storage key:

`truebrief.savedBriefs.v1`

The saved-brief repository:

- Saves a brief.
- Retrieves saved briefs.
- Deletes a saved brief.
- Keeps a maximum of 30 saved briefs.

Saved briefs are browser-specific. This is not a shared server database.

### Theme preference

Theme selection uses:

`truebrief-theme`

### Reply history

The current `ReplyPanel` maintains reply state inside the component. Persistent reply-history restoration after a page refresh is still a planned improvement.

---

## Testing

TrueBrief uses Vitest for unit/integration tests and Playwright for browser-level E2E tests.

### Run unit and integration tests

```bash
npm test
```

### Install the Playwright browser

```bash
npx playwright install chromium
```

### Run browser E2E tests

First create a production build:

```bash
npm run build
```

Then run:

```bash
npm run test:e2e
```

The current Playwright configuration:

- Uses Chromium.
- Runs against `http://127.0.0.1:3100`.
- Starts the production server automatically.
- Stores test output under `test-results/`.
- Captures screenshots, videos, and traces when tests fail.

Ensure port `3100` is available.

### Run lint

```bash
npm run lint
```

Lint is a configured command; a clean lint result should be verified separately before release.

### Last verified test baseline

During the current development cycle:

- Vitest: 327 tests passed across 23 test files.
- Playwright: 5 browser E2E tests passed.
- Production build: passed.

These are development verification results and may change as the codebase evolves.

---

## Production Build

Create a production build:

```bash
npm run build
```

Run the production server locally:

```bash
npm start
```

By default, Next.js serves the application on:

http://localhost:3000

---

## Netlify Deployment

**Deployment status: Published on Netlify.**

- Production site: https://truebrief.netlify.app
- Build framework: Next.js.
- Build command: `npm run build`.
- Publish directory: `.next` (Netlify Next.js runtime).
- Current production branch: `main` (changed after Phase 2 was merged).
- Netlify is configured to publish updates from the selected deployment branch and create previews for pull requests.

The project owner reports that Netlify project visibility has now been changed to `Public` and the production branch is `main`. The production URL is intended to be accessible without signing in. Before competition submission, verify the live URL and the key user flows in a private/incognito browser.

Do not add real API credentials to source files or commit them to Git.

---



## Round 1 Scope vs Round 2 Delivery

The Round 1 proposal described a source-agnostic system for text, voice, documents, email, and meeting notes, with a shared normalization layer, AI-assisted extraction, evidence validation, adaptive clarification, and a continuously updated brief.

Round 2 focused on a working and testable text-first MVP:
- Implemented text request analysis, structured requirement statuses, evidence navigation, generated briefs/checklists/questions, and a controlled client reply confirmation workflow.
- Implemented the backend as Next.js API routes with Zod validation and a rules-based analysis engine.
- Used browser local storage for saved briefs and theme preference.
- Deferred voice/document/email ingestion, live LLM integration, a shared database, persistent reply history, and multi-user collaboration.

This is a scope reduction, not a change to the core problem or value proposition. The goal was to deliver and test the central workflow before adding additional input channels and external model dependencies.

## Round 2 Submission Answers

The copy-ready competition form answers, technical details, limitations, and three Round 3 commitments are maintained in [docs/ROUND-2-SUBMISSION.md](docs/ROUND-2-SUBMISSION.md). The updated project report is also prepared for upload to Google Drive; the Drive URL must be added after setting access to "Anyone with the link - Viewer".

## Known Limitations and Roadmap

The following work is not represented as completed functionality.

### Planned dashboard improvements

- Four separate information cards:
  - Missing Brief.
  - Unclear.
  - Cleared.
  - Replies.
- Independent copy functionality for information items.
- Editing and updating individual requirements.
- Synchronization between edits, status counts, and analysis.

### Planned persistence improvements

- Persistent reply history after page refresh.
- Updating an existing saved brief without creating a new ID.
- Synchronizing reply decisions with saved analysis state.

### Planned quality and release work

- Further change-type integration and API scenario coverage.
- Additional browser E2E coverage.
- Manual anonymous/incognito browser QA and real client testing.
- Final release validation and submission-document preparation.

---

## Project Status

TrueBrief is an actively developed MVP.

The current verified baseline includes requirement analysis, evidence navigation, client reply confirmation, theme preference persistence, 327 Vitest tests, five Playwright E2E tests, and a successful GitHub Actions Quality Gate on the Phase 2 code commit (lint, unit/API tests, production build, Chromium installation, and browser E2E). Phase 2 PR #2 has been merged into `main`. The latest main-branch Quality Gate run (#11) passed all workflow steps: lint, unit/API tests, production build, Chromium installation, and browser E2E. Netlify project visibility and production-branch updates are owner-confirmed; anonymous access and end-to-end behavior should be checked before submission.

Persistent reply history, shared server-side saved-brief storage, AI-provider integration, document/voice/email ingestion, collaborative workspaces, and the remaining dashboard roadmap features are not complete.

---

## License

No license has been declared in this repository yet.