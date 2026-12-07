export const DEFAULT_REQUEST_TEXT =
  "Hi, I need a modern website for my business. It should have a home page, about page, and a contact form. I'll share the logo and content. Please do it quickly and within a reasonable budget.";

function makeVerifiedEvidence(evidenceId, sourceId, text, quote, extractedValue) {
  const start = text.indexOf(quote);
  if (start === -1) {
    throw new Error(`Sample quote not found: ${quote}`);
  }
  return {
    evidenceId,
    candidateId: null,
    sourceId,
    quote,
    start,
    end: start + quote.length,
    extractedValue,
    origin: "rules",
    verified: true,
  };
}

const initialSourceId = "src-original-default";

export const INITIAL_BRIEF_STATE = {
  briefId: "brief-default-demo",
  version: 1,
  originalRequest: {
    sourceId: initialSourceId,
    sourceType: "original",
    sequence: 0,
    text: DEFAULT_REQUEST_TEXT,
    acceptedForAnalysis: true,
  },
  replies: [],
  changeHistory: [],
  currentAnalysis: {
    analysisId: "analysis-default-demo-v1",
    briefId: "brief-default-demo",
    version: 1,
    sourceSegments: [
      {
        sourceId: initialSourceId,
        sourceType: "original",
        sequence: 0,
        text: DEFAULT_REQUEST_TEXT,
        acceptedForAnalysis: true,
      },
    ],
    items: [
      {
        fieldId: "pagesAndScope",
        label: "confirmed",
        value: "Home page, About page, Contact form",
        evidence: [
          makeVerifiedEvidence(
            "ev-init-pages",
            initialSourceId,
            DEFAULT_REQUEST_TEXT,
            "home page, about page, and a contact form",
            "Home page, About page, Contact form"
          ),
        ],
        notes: ["Core site pages and contact lead form explicitly requested."],
      },
      {
        fieldId: "contentAndAssets",
        label: "confirmed",
        value: "Client will provide logo and content",
        evidence: [
          makeVerifiedEvidence(
            "ev-init-assets",
            initialSourceId,
            DEFAULT_REQUEST_TEXT,
            "I'll share the logo and content",
            "Client will provide logo and content"
          ),
        ],
        notes: ["Logo and written copy responsibility belongs to the client."],
      },
      {
        fieldId: "designDirection",
        label: "unclear",
        value: null,
        evidence: [
          makeVerifiedEvidence(
            "ev-init-design",
            initialSourceId,
            DEFAULT_REQUEST_TEXT,
            "modern",
            "modern"
          ),
          makeVerifiedEvidence(
            "ev-init-quickly",
            initialSourceId,
            DEFAULT_REQUEST_TEXT,
            "quickly",
            "quickly"
          ),
          makeVerifiedEvidence(
            "ev-init-budget",
            initialSourceId,
            DEFAULT_REQUEST_TEXT,
            "reasonable",
            "reasonable"
          ),
        ],
        notes: [
          '"Modern", "quickly", and "reasonable budget" require concrete visual references, dates, and figures.',
        ],
      },
      {
        fieldId: "deadline",
        label: "missing",
        value: null,
        evidence: [],
        notes: ["No specific delivery date or launch window was provided."],
      },
      {
        fieldId: "budget",
        label: "missing",
        value: null,
        evidence: [],
        notes: ["No approved budget range or ceiling was specified."],
      },
    ],
    counts: {
      confirmed: 2,
      unclear: 1,
      missing: 2,
      conflicting: 0,
      total: 5,
    },
    projectBrief:
      "A modern business website with key pages and a contact form, using client-provided content, to be delivered quickly within a reasonable budget.",
    checklist: [
      {
        itemId: "chk-pages",
        fieldId: "pagesAndScope",
        text: "Design and build Home page, About page, and Contact form",
        group: "deliverable",
        checked: false,
        evidence: [
          makeVerifiedEvidence(
            "ev-chk-pages",
            initialSourceId,
            DEFAULT_REQUEST_TEXT,
            "home page, about page, and a contact form",
            "Home page, About page, Contact form"
          ),
        ],
      },
      {
        itemId: "chk-assets",
        fieldId: "contentAndAssets",
        text: "Collect logo and website copy from the client before layout freeze",
        group: "deliverable",
        checked: false,
        evidence: [
          makeVerifiedEvidence(
            "ev-chk-assets",
            initialSourceId,
            DEFAULT_REQUEST_TEXT,
            "I'll share the logo and content",
            "Client will provide logo and content"
          ),
        ],
      },
      {
        itemId: "chk-design",
        fieldId: "designDirection",
        text: "Confirm visual direction and reference sites for 'modern' look",
        group: "resolve_before_start",
        checked: false,
        evidence: [
          makeVerifiedEvidence(
            "ev-chk-design",
            initialSourceId,
            DEFAULT_REQUEST_TEXT,
            "modern",
            "modern"
          ),
        ],
      },
      {
        itemId: "chk-deadline",
        fieldId: "deadline",
        text: "Agree on an exact launch date instead of 'quickly'",
        group: "resolve_before_start",
        checked: false,
        evidence: [],
      },
      {
        itemId: "chk-budget",
        fieldId: "budget",
        text: "Confirm approved budget range before kickoff",
        group: "resolve_before_start",
        checked: false,
        evidence: [],
      },
    ],
    questions: [
      {
        questionId: "q-deadline",
        fieldId: "deadline",
        text: "What is the exact target launch date or timeline you are aiming for?",
        score: 10,
        priority: "high",
        unresolvedStatus: "missing",
        evidence: [],
      },
      {
        questionId: "q-budget",
        fieldId: "budget",
        text: "What is your approved budget range for this project?",
        score: 8,
        priority: "high",
        unresolvedStatus: "missing",
        evidence: [],
      },
      {
        questionId: "q-design",
        fieldId: "designDirection",
        text: "Could you share 2-3 reference websites that match the modern style you have in mind?",
        score: 4.8,
        priority: "low",
        unresolvedStatus: "unclear",
        evidence: [
          makeVerifiedEvidence(
            "ev-q-design",
            initialSourceId,
            DEFAULT_REQUEST_TEXT,
            "modern",
            "modern"
          ),
        ],
      },
    ],
    rejectedCandidateCount: 0,
    processingMode: "rules_only",
    usedAI: false,
    warnings: [],
  },
};

export const EXAMPLE_REQUESTS = [
  {
    id: "ex-business-site",
    title: "Small Business Website",
    tag: "Vague Timeline & Budget",
    description:
      "Classic starter inquiry with confirmed pages and client-provided assets, but vague design, deadline, and budget wording.",
    text: DEFAULT_REQUEST_TEXT,
  },
  {
    id: "ex-conflicting-ecommerce",
    title: "E-commerce Store Redesign",
    tag: "Conflicting Numbers",
    description:
      "Detailed scope with clear features, alongside conflicting budget figures and delivery dates that require client confirmation.",
    text:
      "We need an online store built on Shopify with product search, cart, and Stripe checkout. We will provide product photos and descriptions. Budget is $4,500, though finance mentioned $3,000 max. We need to launch by 15 November 2026, or ideally 01 November 2026 before holiday sales.",
  },
  {
    id: "ex-saas-landing",
    title: "B2B SaaS Marketing Site",
    tag: "Well-Specified",
    description:
      "Structured brief with target audience, 5 pages, tech stack, and concrete timeline and budget.",
    text:
      "Build a marketing website in Next.js and Vercel for B2B finance teams. Include Home, Product, Pricing, Case Studies, and Contact pages with a demo booking form and analytics. Budget is $8,000 and deadline is 20 December 2026. We will supply all brand guidelines and copy, and expect 2 revision rounds.",
  },
  {
    id: "ex-clinic-portal",
    title: "Dental Clinic Booking Website",
    tag: "Unclear Scope",
    description:
      "Short client message mentioning appointment booking and several pages without hosting, deadline, or budget.",
    text:
      "Looking for a clean and user-friendly website for our dental clinic with online appointment booking and a few informational pages for patients. We need it as soon as possible at an affordable price.",
  },
];
