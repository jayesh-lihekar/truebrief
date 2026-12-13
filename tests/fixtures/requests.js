// Sample requests with reference labels used by the labelling and detection tests.

export const DEMO_REQUEST =
  "Hi, I need a modern website for my business. It should have a home page, about page, and a contact form. I'll share the logo and content. Please do it quickly and within a reasonable budget.";

export const ECOMMERCE_REQUEST =
  "We need an e-commerce website for young professionals. Pages: home, shop, about, contact. Features: login, payment gateway, blog. We will provide the logo and all content. Design should be minimal and modern with blue colours. Deadline is 30 June 2026. Budget is INR 80000. Use Next.js hosted on Vercel. You handle development; we handle content. Done means deployed live and approved by us. Includes 2 rounds of revisions. 3 months of support and maintenance after launch.";

export const REQUEST_CASES = Object.freeze([
  {
    name: "pages listed with the word page are all confirmed",
    text: "I need a home page, about page, and a contact form.",
    expected: {
      pagesAndScope: { label: "confirmed", values: ["Home page", "About page"] },
    },
    expectedCounts: { conflicting: 0 },
  },
  {
    name: "two budgets in one message are conflicting",
    text: "Budget is $500, maybe $800.",
    expected: { budget: { label: "conflicting" } },
  },
  {
    name: "a feature list is confirmed with every feature",
    text: "Features: login, payment gateway, blog.",
    expected: {
      features: {
        label: "confirmed",
        values: ["User authentication", "Payment integration", "Blog"],
      },
    },
  },
  {
    name: "full e-commerce request",
    text: ECOMMERCE_REQUEST,
    expected: {
      pagesAndScope: {
        label: "confirmed",
        values: ["Home page", "Shop page", "About page", "Contact page"],
      },
      targetAudience: { label: "confirmed" },
      definitionOfDone: { label: "confirmed" },
      features: { notLabel: "conflicting" },
      contentAndAssets: { notLabel: "conflicting" },
      technologyAndHosting: { notLabel: "conflicting" },
      responsibilities: { notLabel: "conflicting" },
    },
  },
]);

// Original request + accepted reply that states a different budget.
export const CROSS_SOURCE_BUDGET = Object.freeze({
  original: "Budget is $500.",
  reply: "Budget is $800.",
  expectedLabel: "conflicting",
});
