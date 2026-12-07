import { Inter, Source_Serif_4, Geist_Mono } from "next/font/google";
import Script from "next/script";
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
export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${sourceSerif.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light" />

      </head>
      <body className="min-h-full flex flex-col font-sans">
        <Script src="/truebrief-theme-bootstrap.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
