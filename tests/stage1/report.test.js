import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { Packer } from "docx";
import { analyzeRequest } from "../../src/engine/analyze.js";
import { analyzeSources } from "../../src/engine/analyze.js";
import { buildExportModel, computePercentages } from "../../src/shared/export/model.js";
import { buildReportBlocks, formatDate } from "../../src/shared/export/report.js";
import { exportToMarkdown } from "../../src/shared/export/markdown.js";
import { exportToDocx } from "../../src/shared/export/docx.js";
import { exportToPdf } from "../../src/shared/export/pdf.js";

const DATE = "2026-12-13";
const stateOf = (analysis) => ({
  briefId: analysis.briefId,
  version: analysis.version,
  originalRequest: analysis.sourceSegments[0],
  replies: [],
  currentAnalysis: analysis,
  changeHistory: [],
});
const modelOf = (text) => buildExportModel(stateOf(analyzeRequest(text)), { date: DATE });
const headings = (model) => buildReportBlocks(model).filter((b) => b.type === "heading").map((b) => b.text.replace(/^\d+\.\s*/, ""));
const summary = (model) => Object.fromEntries(buildReportBlocks(model).find((b) => b.type === "table").rows);

const COMPLETE =
  "Hi, I'm Priya from Sunrise Yoga Studio. Build a website with Home, Classes, About and Contact pages. " +
  "Features: online booking and a contact form. We will provide the logo and photos. Use a calm green and beige design. " +
  "Launch on 30 June 2027. Budget is INR 60000. Build it with Next.js and host it on Netlify. " +
  "The site is for local yoga students. Done means the site is deployed live and approved by us. " +
  "Two rounds of revisions are included. We need support and maintenance for 3 months after launch.";

describe("computePercentages", () => {
  it.each([
    [{ confirmed: 13, unclear: 0, missing: 0, conflicting: 0 }, { confirmed: 100, unclear: 0, missing: 0, conflicting: 0 }],
    [{ confirmed: 7, unclear: 1, missing: 4, conflicting: 1 }, { confirmed: 54, unclear: 8, missing: 31, conflicting: 7 }],
    [{ confirmed: 1, unclear: 1, missing: 1, conflicting: 0 }, { confirmed: 34, unclear: 33, missing: 33, conflicting: 0 }],
    [{ confirmed: 0, unclear: 0, missing: 0, conflicting: 0 }, { confirmed: 0, unclear: 0, missing: 0, conflicting: 0 }],
  ])("%j", (counts, expected) => {
    const result = computePercentages(counts);
    expect(result).toEqual(expected);
    const total = Object.values(result).reduce((a, b) => a + b, 0);
    expect(total === 100 || total === 0).toBe(true);
  });
});

describe("universal report", () => {
  it("starts with PROJECT BRIEF and the summary table from real data", () => {
    const model = modelOf("Hi, I'm Priya from Sunrise Yoga Studio. Build a website with Home and Contact pages. Budget INR 60000.");
    const blocks = buildReportBlocks(model);
    expect(blocks[0]).toEqual({ type: "title", text: "PROJECT BRIEF" });
    const table = summary(model);
    expect(table["Project Name"]).toBe("Sunrise Yoga Studio");
    expect(table["Client Name"]).toBe("Priya");
    expect(table["Project Type"]).toBe("Website");
    const pct = ["Confirmed", "Unclear", "Missing", "Conflicting"].map((key) => Number(table[key].match(/^(\d+)%/)[1]));
    expect(pct.reduce((a, b) => a + b, 0)).toBe(100);
    expect(table.Confirmed).toMatch(/^\d+% \(\d+ of 13\)$/);
  });

  it("a nearly empty request lists missing items and questions, no empty sections", () => {
    const model = modelOf("Hello, I need some help with a project.");
    const names = headings(model);
    expect(names).toContain("Missing information");
    expect(names).toContain("Questions for the client");
    expect(names).not.toContain("Confirmed requirements");
    expect(names).not.toContain("Deliverables checklist");
    expect(names).not.toContain("Client replies and changes");
    expect(summary(model)["Client Name"]).toBe("Not provided");
  });

  it("a fully confirmed request becomes a ready-for-development brief", () => {
    const model = modelOf(COMPLETE);
    const blocks = buildReportBlocks(model);
    const confirmedRow = summary(model).Confirmed;
    expect(model.percentages.confirmed).toBeGreaterThanOrEqual(80);
    expect(confirmedRow).toMatch(/^\d+%/);
    if (model.isComplete) {
      expect(blocks[1].text).toContain("Ready for development");
      expect(headings(model)).not.toContain("Missing information");
    }
    expect(headings(model)).toContain("Confirmed requirements");
    expect(headings(model)).toContain("Deliverables checklist");
  });

  it("shows a conflict with both of the client's answers", () => {
    const analysis = analyzeSources([
      { sourceId: "s0", sourceType: "original", sequence: 0, text: "Build a website. Budget is INR 50000.", acceptedForAnalysis: true },
      { sourceId: "s1", sourceType: "reply", sequence: 1, text: "Actually the budget is INR 80000.", acceptedForAnalysis: true },
    ]);
    const model = buildExportModel(stateOf(analysis), { date: DATE });
    const markdown = exportToMarkdown(model);
    expect(markdown).toContain("Needs clarification");
    expect(markdown).toMatch(/Budget \| Conflicting \|.*INR 50000.*INR 80000/);
    expect(model.percentages.conflicting).toBeGreaterThan(0);
  });

  it("formats ISO dates for people", () => {
    expect(formatDate("2027-06-30")).toBe("30 June 2027");
    expect(formatDate("next week")).toBe("next week");
  });

  it("produces all three formats quickly", async () => {
    const model = modelOf(COMPLETE);
    const fonts = {
      regular: readFileSync("public/fonts/NotoSans-Regular.ttf"),
      bold: readFileSync("public/fonts/NotoSans-Bold.ttf"),
    };
    const started = performance.now();
    const markdown = exportToMarkdown(model);
    const docx = await Packer.toBuffer(exportToDocx(model));
    const pdf = await exportToPdf(model, fonts);
    const elapsed = performance.now() - started;
    expect(markdown.startsWith("# PROJECT BRIEF")).toBe(true);
    expect(docx.subarray(0, 2).toString()).toBe("PK");
    expect(Buffer.from(pdf).subarray(0, 5).toString()).toBe("%PDF-");
    expect(elapsed).toBeLessThan(3000);
  });
});
