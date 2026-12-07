import { Inter, Source_Serif_4, Geist_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata = {
  title: "TrueBrief — From Vague Requests to Clear Project Briefs",
  description:
    "Turn client messages into clear, evidence-backed project requirements and actionable briefs.",
};

// Hydration-safe pre-paint bootstrap using CSSStyleSheet / adoptedStyleSheets
// so no React-managed DOM attributes or nodes are mutated before hydration.
const bootInitScript = `
(function() {
  try {
    if (typeof CSSStyleSheet === "undefined" || !("adoptedStyleSheets" in document)) return;
    var sheets = [];
    var storedTheme =
      localStorage.getItem("truebrief-theme") ||
      localStorage.getItem("truebrief.color-scheme");
    if (storedTheme === "dark") {
      var darkSheet = new CSSStyleSheet();
      darkSheet.replaceSync(
        ":root { color-scheme: dark; --tb-canvas: #131614; --tb-header: #171b18; --tb-surface: #1b201d; --tb-surface-pure: #151917; --tb-surface-muted: #222824; --tb-surface-subtle: #1e2420; --tb-ink: #eef1ee; --tb-ink-secondary: #aeb5af; --tb-ink-muted: #8a928c; --tb-border: #2c332e; --tb-border-strong: #39423c; --tb-forest: #27664e; --tb-forest-hover: #2f775c; --tb-forest-active: #1f5440; --tb-forest-soft: #1d2b23; --tb-forest-soft-border: #2b4034; --tb-confirmed-bg: #17271d; --tb-confirmed-border: #24402e; --tb-confirmed-bar: #1c2d22; --tb-confirmed-ink: #72cf92; --tb-confirmed-dot: #2e9150; --tb-unclear-bg: #292014; --tb-unclear-border: #44341e; --tb-unclear-bar: #2d2316; --tb-unclear-ink: #f0b563; --tb-unclear-dot: #d08826; --tb-missing-bg: #2c1919; --tb-missing-border: #4a2627; --tb-missing-bar: #301b1b; --tb-missing-ink: #f08989; --tb-missing-dot: #c84445; --tb-conflicting-bg: #172331; --tb-conflicting-border: #263c54; --tb-conflicting-bar: #1a2838; --tb-conflicting-ink: #7bb8f5; --tb-conflicting-dot: #3174b8; --tb-wave-1: #293d31; --tb-wave-2: #223329; --tb-bolt-ink: #6ac48a; --tb-shadow-card: 0 1px 2px rgba(0, 0, 0, 0.28); --tb-shadow-lift: 0 8px 22px -6px rgba(0, 0, 0, 0.45), 0 2px 6px -2px rgba(0, 0, 0, 0.3); }"
      );
      sheets.push(darkSheet);
      window.__tbBootDarkSheet = darkSheet;
    }

    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var seen = sessionStorage.getItem("truebrief.intro_seen") === "1";
    if (!reduced && !seen) {
      var introHideSheet = new CSSStyleSheet();
      introHideSheet.replaceSync("[data-tb-shell] { opacity: 0; }");
      sheets.push(introHideSheet);
      window.__tbBootIntroSheet = introHideSheet;
    }

    if (sheets.length > 0) {
      document.adoptedStyleSheets = [].concat(Array.from(document.adoptedStyleSheets || []), sheets);
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${sourceSerif.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light" />
        <script dangerouslySetInnerHTML={{ __html: bootInitScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
