# TrueBrief

**Turn vague client requests into structured, evidence-checked project briefs.**

TrueBrief reads a client's project request, extracts 13 requirement fields and labels each one Confirmed, Unclear, Missing or Conflicting. Every Confirmed and Unclear item is tied to an exact quote from the client's text. It then writes a brief, a deliverables checklist and up to 10 ranked clarification questions. Client replies stay pending until you accept or reject them, so no guess, AI output or reply silently becomes an agreed requirement.

Live site: https://truebrief-two.vercel.app (hosted on Vercel)

Final report (Round 3): [PDF](report/TrueBrief_Round3_Report.pdf) · [Word](report/TrueBrief_Round3_Report.docx) · [Google Drive](https://drive.google.com/drive/folders/1cE86BUTR0up83oj_E7P6N5xGuSLm8QDF?usp=drive_link)

### Try it in one minute

1. Open the live site and paste:
   `Hi, I'm Priya from Bloom Boutique. We need an e-commerce website to sell sarees with payment gateway, cart and WhatsApp chat. Budget is INR 80000. Actually budget is INR 1 lakh. We will send product photos. We want it live by next Friday and the design should look modern.`
2. Click **Analyze Request**. All four statuses appear: the budget is Conflicting, "next Friday" and "modern" are Unclear.
3. Open **Open Questions**, click **Send brief** and open the email draft in Gmail or copy it.
4. Paste a client answer such as `Our final budget is INR 1 lakh and we need it live by 20 December 2026.`, then **Accept reply**. The brief updates.
5. Export the brief as PDF, Word or Markdown.

---

## Requirements

- Node.js 20 or newer (developed and tested on Node.js 22) and npm.
- Windows, macOS or Linux.
- Optional: a Groq API key (or a Google Gemini API key) for "AI assist". Without a key, TrueBrief runs rules-only.

## Getting started

```bash
git clone https://github.com/jayesh-lihekar/truebrief.git
cd truebrief
npm install
```

Copy the example environment file:

```bash
cp .env.example .env.local
```

On Windows PowerShell use `Copy-Item .env.example .env.local`.

### Run without an AI key (rules-only)

Leave `GROQ_API_KEY` and `GEMINI_API_KEY` empty. Everything works; the analysis is rules-only and the result says so.

### Run with AI assist (Groq, used on the live site)

Create a key at console.groq.com (API Keys) and set it in `.env.local` (never commit it):

```env
GROQ_API_KEY=your-groq-key
GROQ_MODEL=openai/gpt-oss-20b
AI_TIMEOUT_MS=20000
```

Gemini still works instead: set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) and leave `GROQ_API_KEY` empty. When both keys are set, Groq is used unless `AI_PROVIDER=gemini`.

Keys are read only on the server. Do not give them a `NEXT_PUBLIC_` prefix.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server on http://localhost:3000 |
| `npm test` | Run the unit and API tests (Vitest) |
| `npm run lint` | Run ESLint |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm run test:e2e` | Run the browser tests (Playwright; run `npx playwright install chromium` once first) |

---

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | No | Enables AI assist. Empty means rules-only. Server only. |
| `GEMINI_MODEL` | No | Gemini model name. Defaults to `gemini-3.8-flash`. |
| `GROQ_API_KEY` | No | Uses Groq instead of Gemini for AI assist. Server only. |
| `GROQ_MODEL` | No | Groq model name. Set it to a current Groq chat model; the live site uses `openai/gpt-oss-20b`. It is also the built-in default. |
| `AI_PROVIDER` | No | `groq` or `gemini` to choose when both keys are set. |
| `AI_TIMEOUT_MS` | No | AI time limit in ms (2000-60000). Default 9000. The live site on Vercel uses 20000. |

## Deploying to Vercel

The live site runs on Vercel's free Hobby plan and redeploys on every push to `main`.

1. Go to vercel.com, sign in with GitHub and choose **Add New → Project**.
2. Import the `truebrief` repository. Vercel detects Next.js; keep the default build settings and root directory `./`.
3. Under **Environment Variables** (Production), add:
   - `GROQ_API_KEY`: your Groq key (type Secret)
   - `GROQ_MODEL`: `openai/gpt-oss-20b` (type Config)
   - `AI_TIMEOUT_MS`: `20000` (type Config)
4. Click **Deploy**. Without a key the site runs rules-only.
5. Check `https://<your-project>.vercel.app/api/health`: `"aiConfigured": true` means the key was found.

After changing an environment variable, redeploy (Deployments, then Redeploy) so the site uses it. If AI assist fails, the result says "Rules-only" with a short **Details** line (service, model, each attempt and the provider's reason, with keys masked), and the same line appears in the Vercel function logs as `[ai] ...`.

The site can also run on Netlify (connect the repository, production branch `main`, same environment variables). Keep `AI_TIMEOUT_MS` at the default 9000 there so the AI call ends inside Netlify's shorter function limit.

---

## Features

- **Request analysis** of up to 3,000 characters into 13 requirement fields.
- **Four labels**:
  - Confirmed: a concrete value with verified quotes. Multi-value fields (pages, features, content, responsibilities, technology, design) list every value.
  - Unclear: vague wording ("modern", "ASAP"), approximate amounts and rates ("around 50k", "Rs 2 per word"), period deadlines ("next Friday", "by March 2027", "before Diwali"), or an AI suggestion that still needs client confirmation.
  - Missing: nothing found.
  - Conflicting: two different values for the same field, in one message or between the request and an accepted reply, shown with both quotes.
- **Exact evidence**: every quote is checked against the source text at its character positions.
- **Statements that are not requirements are ignored**: questions, negations ("No login is needed") and technology the client wants to leave.
- **Industry-aware analysis**: website, mobile app, software, video, graphic design, digital marketing, content writing, event management, consulting or general. Each industry has its own field labels and questions.
- **Brief, deliverables checklist and up to 10 ranked questions.**
- **Send brief**: turns the top 5 open questions into an email draft (formal or friendly) with your contact details. Open it in your email app or Gmail, or copy it; you always send it yourself. Sent questions are marked "Sent – waiting for answer".
- **Client reply workflow**: replies stay pending until accepted or rejected; accepting a reply for one field changes only that field.
- **AI assist (optional)**: an **AI assist** switch appears when the server has a key. The AI (Groq on the live site, or Gemini) may suggest items, but every suggestion must pass the exact-quote verifier and can never make a field Confirmed by itself. Any AI failure falls back to rules-only.
- **Document upload**: the **Upload file** button (or drag-and-drop onto the request box) turns TXT, PDF and DOCX up to 2 MB into text for review before analysis.
- **Export**: the **Export** button on the Project Brief tab downloads Markdown, Word or PDF, built from one export model containing only verified values; unresolved fields say "To be confirmed".
- **Saved briefs** in the browser (localStorage), light and dark theme.

## Supported upload files

| Type | Extension | Notes |
|---|---|---|
| Plain text | `.txt` | UTF-8; a byte-order mark is removed |
| PDF | `.pdf` | Must contain selectable text; scanned images and password-protected files are rejected |
| Word | `.docx` | Raw text is extracted |

Maximum size: 2 MB. Extension, MIME type and file signature are all checked. Text over 3,000 characters is returned in full with its length so you can trim it; it is never cut silently.

---

## API routes

| Route | Purpose |
|---|---|
| `GET /api/health` | `{ ok, aiConfigured }`; `aiConfigured` tells the UI whether AI assist can be offered |
| `POST /api/analyze` | `{ requestText, useAI? }` → analysis result (includes `aiUsed`, `aiAccepted`, `aiRejected`, `fallbackReason`) |
| `POST /api/extract` | multipart form with one `file` → `{ text, fileName, charCount }` |
| `POST /api/reply` | Records a client reply as pending confirmation |
| `POST /api/reply/confirm` | Accepts or rejects a pending reply |

All request and response bodies are validated with the Zod schemas in `src/shared/schemas.js`. See `docs/CONTRACT.md` for the full data contract.

## Project structure

```text
src/
  app/
    api/            analyze, extract, health, reply, reply/confirm routes
    page.js         main page (frontend)
  components/       UI components (frontend)
  hooks/, lib/      browser state, storage and API client (frontend)
  engine/
    normalise.js    same-length matching copy; original text untouched
    detectors/      rule detectors, question and negation filters
    verify.js       exact-quote evidence verifier
    label.js        13-field labeller
    generate/       brief, checklist and questions
    reply.js        reply submit and confirm
    analyze.js      rules pipeline
    analyze-ai.js   optional AI-assisted analysis with fallback
    ai-merge.js     merge rules for verified AI suggestions
    llm/            Groq and Gemini clients and provider selection (server only)
    extract/        TXT, PDF and DOCX text extraction (server only)
  shared/
    schemas.js      Zod contracts
    export/         export model, Markdown, Word and PDF generators
    saved-brief.js  safe parsing of saved briefs
public/fonts/       Noto Sans for PDF export (SIL Open Font License)
tests/              Vitest unit and API tests, fixtures
e2e/                Playwright browser tests
docs/               contract, ownership and round notes
```

---

## Known limitations

- No database and no accounts: saved briefs live in the browser, and the server trusts the brief state the browser sends.
- The rules engine is English-focused and conservative; it prefers Missing over a wrong Confirmed (for example "We do not have a logo, please design one" drops "logo").
- AI assist needs a Groq or Gemini key and network access; it only fills Unclear suggestions and never confirms a field. Free AI plans have rate limits; when a limit is hit the result falls back to rules-only.
- Scanned PDFs (images without text) are not read; there is no OCR.
- Detection is mainly English with some Hinglish phrases; a monthly amount with no currency or "budget" word is not detected as the budget.

More detail: `docs/round3-notes.md`.

## License

Not specified yet.
