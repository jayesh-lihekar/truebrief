import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { Packer } from "docx";
import { PDFDocument } from "pdf-lib";

import { analyzeRequest } from "../../src/engine/analyze.js";
import { processReply, confirmReplyMatch } from "../../src/engine/reply.js";
import {
  buildExportModel,
  TO_BE_CONFIRMED,
  CONFLICTING_TEXT,
} from "../../src/shared/export/model.js";
import { exportToMarkdown } from "../../src/shared/export/markdown.js";
import { exportToDocx } from "../../src/shared/export/docx.js";
import { exportToPdf } from "../../src/shared/export/pdf.js";
import { exportFileName } from "../../src/shared/export/filename.js";

const DATE = "2026-12-13";
const ORIGINAL =
  "We need a business website for our bakery. It should have a home page and an about page. Budget is ₹50,000 and we want it café-style.";

function stateFor(analysis) {
  return {
    briefId: analysis.briefId,
    version: analysis.version,
    originalRequest: analysis.sourceSegments[0],
    replies: [],
    currentAnalysis: analysis,
    changeHistory: [],
  };
}

function apply(state, result) {
  return {
    ...state,
    version: result.analysis.version,
    replies: state.replies.some((r) => r.replyId === result.reply.replyId)
      ? state.replies.map((r) => (r.replyId === result.reply.replyId ? result.reply : r))
      : [...state.replies, result.reply],
    currentAnalysis: result.analysis,
    changeHistory: [...state.changeHistory, result.changeList],
  };
}

// Original -> accepted deadline reply -> a second reply left pending.
let briefState;

beforeAll(() => {
  let state = stateFor(analyzeRequest(ORIGINAL, { briefId: "brief-test", analysisId: "analysis-test" }));

  const accepted = processReply({ briefState: state, newReply: { text: "The deadline is 30 June 2026." } });
  state = apply(state, accepted);
  state = apply(
    state,
    confirmReplyMatch({
      briefState: state,
      briefId: state.briefId,
      replyId: accepted.reply.replyId,
      matchedFieldId: "deadline",
      confirmed: true,
    })
  );

  const pending = processReply({ briefState: state, newReply: { text: "Our target audience is students." } });
  briefState = apply(state, pending);
});

describe("buildExportModel", () => {
  it("lists all 13 fields and only verified confirmed values", () => {
    const model = buildExportModel(briefState, { date: DATE });
    expect(model.fields).toHaveLength(13);

    for (const field of model.fields) {
      if (field.status === "confirmed") {
        expect(field.value).toBeTruthy();
        expect(field.quotes.length).toBeGreaterThan(0);
        for (const quote of field.quotes) {
          const source = briefState.currentAnalysis.sourceSegments.find((s) => s.sourceId === quote.sourceId);
          expect(source.text.slice(quote.start, quote.end)).toBe(quote.text);
        }
      } else {
        expect([TO_BE_CONFIRMED, CONFLICTING_TEXT]).toContain(field.display);
      }
    }
  });

  it("shows 'To be confirmed' for every unresolved field", () => {
    const model = buildExportModel(briefState, { date: DATE });
    const unresolved = briefState.currentAnalysis.items.filter(
      (item) => item.label === "unclear" || item.label === "missing"
    );
    expect(unresolved.length).toBeGreaterThan(0);
    for (const item of unresolved) {
      expect(model.fields.find((field) => field.fieldId === item.fieldId).display).toBe(TO_BE_CONFIRMED);
    }
  });

  it("never exports a value whose quote fails verification", () => {
    const tampered = structuredClone(briefState);
    const budget = tampered.currentAnalysis.items.find((item) => item.fieldId === "budget");
    budget.evidence[0].quote = "₹999,999";
    const field = buildExportModel(tampered, { date: DATE }).fields.find((f) => f.fieldId === "budget");
    expect(field.status).not.toBe("confirmed");
    expect(field.display).toBe(TO_BE_CONFIRMED);
  });

  it("does not export a pending reply as accepted or confirmed", () => {
    const model = buildExportModel(briefState, { date: DATE });
    expect(model.acceptedReplies.map((reply) => reply.text)).toEqual(["The deadline is 30 June 2026."]);
    expect(JSON.stringify(model)).not.toContain("Our target audience is students.");
    expect(model.fields.find((field) => field.fieldId === "targetAudience").display).toBe(TO_BE_CONFIRMED);
  });

  it("includes the change history", () => {
    const model = buildExportModel(briefState, { date: DATE });
    expect(model.changeHistory.some((change) => change.fieldId === "deadline" && change.changeType === "added")).toBe(true);
  });

  it("marks conflicting fields with both quotes", () => {
    const text = "Budget is INR 50000.";
    let state = stateFor(analyzeRequest(text));
    const reply = processReply({ briefState: state, newReply: { text: "Budget is INR 80000." } });
    state = apply(state, reply);
    state = apply(state, confirmReplyMatch({
      briefState: state, briefId: state.briefId, replyId: reply.reply.replyId, matchedFieldId: "budget", confirmed: true,
    }));
    const field = buildExportModel(state, { date: DATE }).fields.find((f) => f.fieldId === "budget");
    expect(field.display).toBe(CONFLICTING_TEXT);
    expect(field.quotes.map((quote) => quote.text)).toEqual(["INR 50000", "INR 80000"]);
  });
});

describe("export formats", () => {
  it("Markdown output matches the snapshot", () => {
    expect(exportToMarkdown(buildExportModel(briefState, { date: DATE }))).toMatchSnapshot();
  });

  it("Markdown keeps non-ASCII text", () => {
    const markdown = exportToMarkdown(buildExportModel(briefState, { date: DATE }));
    expect(markdown).toContain("₹50,000");
    expect(markdown).toContain("Missing information");
  });

  it("builds a Word document", async () => {
    const buffer = await Packer.toBuffer(exportToDocx(buildExportModel(briefState, { date: DATE })));
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
  });

  it("builds a PDF with an embedded font that renders ₹ and é", async () => {
    const fonts = {
      regular: readFileSync("public/fonts/NotoSans-Regular.ttf"),
      bold: readFileSync("public/fonts/NotoSans-Bold.ttf"),
    };
    const bytes = await exportToPdf(buildExportModel(briefState, { date: DATE }), fonts);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(0);
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
    // The full fonts must be embedded: pdf-lib's font subsetting drops most
    // Noto Sans glyphs, so the PDF looked empty in viewers. Full fonts make
    // the file several hundred KB; a subset would be far smaller.
    expect(bytes.length).toBeGreaterThan(400000);
  });

  it("makes a safe file name", () => {
    expect(exportFileName("Business website / Café <1>", "2026-12-13", "md"))
      .toBe("truebrief-business-website-cafe-1-2026-12-13.md");
    expect(exportFileName("", "2026-12-13", "pdf")).toBe("truebrief-brief-2026-12-13.pdf");
  });
});
