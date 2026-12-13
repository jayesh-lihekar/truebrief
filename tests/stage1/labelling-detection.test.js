import { describe, it, expect } from "vitest";

import { analyzeRequest } from "../../src/engine/analyze.js";
import { processReply, confirmReplyMatch } from "../../src/engine/reply.js";
import { FIELD_DEFINITIONS } from "../../src/engine/data/fields.js";
import {
  REQUEST_CASES,
  CROSS_SOURCE_BUDGET,
  DEMO_REQUEST,
} from "../fixtures/requests.js";

function itemOf(analysis, fieldId) {
  return analysis.items.find((item) => item.fieldId === fieldId);
}

describe("labelling and detection fixtures", () => {
  for (const testCase of REQUEST_CASES) {
    it(testCase.name, () => {
      const analysis = analyzeRequest(testCase.text);

      for (const [fieldId, expected] of Object.entries(testCase.expected)) {
        const item = itemOf(analysis, fieldId);

        if (expected.label) expect(item.label, fieldId).toBe(expected.label);
        if (expected.notLabel) expect(item.label, fieldId).not.toBe(expected.notLabel);
        if (expected.values) {
          for (const value of expected.values) {
            expect(item.value, fieldId).toContain(value);
          }
        }
      }

      for (const [label, count] of Object.entries(testCase.expectedCounts ?? {})) {
        expect(analysis.counts[label]).toBe(count);
      }
    });
  }

  it("multi-value evidence keeps every quote", () => {
    const features = itemOf(
      analyzeRequest("Features: login, payment gateway, blog."),
      "features"
    );
    expect(features.evidence.map((entry) => entry.quote)).toEqual([
      "login",
      "payment gateway",
      "blog",
    ]);
  });

  it("same-source conflicting item carries the clarification note and all evidence", () => {
    const budget = itemOf(analyzeRequest("Budget is $500, maybe $800."), "budget");
    expect(budget.value).toBeNull();
    expect(budget.evidence).toHaveLength(2);
    expect(budget.label).toBe("conflicting");
    expect(budget.notes).toContain(
      "Multiple different verified values were detected. Clarification is required."
    );
  });

  it("original budget plus a different accepted reply budget is conflicting", () => {
    const analysis = analyzeRequest(CROSS_SOURCE_BUDGET.original);
    const state = {
      briefId: analysis.briefId,
      version: analysis.version,
      originalRequest: analysis.sourceSegments[0],
      replies: [],
      currentAnalysis: analysis,
      changeHistory: [],
    };
    const pending = processReply({
      briefState: state,
      newReply: { text: CROSS_SOURCE_BUDGET.reply },
    });
    const pendingState = {
      ...state,
      version: pending.analysis.version,
      replies: [pending.reply],
      currentAnalysis: pending.analysis,
      changeHistory: [pending.changeList],
    };

    const result = confirmReplyMatch({
      briefState: pendingState,
      briefId: pendingState.briefId,
      replyId: pending.reply.replyId,
      matchedFieldId: "budget",
      confirmed: true,
    });

    expect(itemOf(result.analysis, "budget").label).toBe(
      CROSS_SOURCE_BUDGET.expectedLabel
    );
  });
});

describe("questions are not client statements", () => {
  it("the demo's clarification questions confirm no field", () => {
    const questions = analyzeRequest(DEMO_REQUEST)
      .questions.map((question) => question.text)
      .join("\n");

    expect(analyzeRequest(questions).counts.confirmed).toBe(0);
  });

  it("every field question template confirms no field", () => {
    const questions = FIELD_DEFINITIONS.map(
      (field) => field.questionTemplate
    ).join("\n");

    expect(analyzeRequest(questions).counts.confirmed).toBe(0);
  });

  it("the hosting question does not confirm technologyAndHosting", () => {
    const item = itemOf(
      analyzeRequest("Are there any required technologies or hosting preferences?"),
      "technologyAndHosting"
    );
    expect(item.label).not.toBe("confirmed");
  });

  it("a statement with a '?' elsewhere still produces values", () => {
    const item = itemOf(
      analyzeRequest("Budget is $500 (or less?) for the whole site."),
      "budget"
    );
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("USD 500");
  });
});

describe("demo request counts", () => {
  it("prints the before/after counts", () => {
    const { counts } = analyzeRequest(DEMO_REQUEST);
    console.log("DEMO COUNTS", JSON.stringify(counts));
    expect(counts.total).toBe(13);
    expect(counts.conflicting).toBe(0);
  });
});

describe("new detectors stay conservative", () => {
  it("'website for my business' is not a target audience", () => {
    const item = itemOf(
      analyzeRequest("I need a website for my business."),
      "targetAudience"
    );
    expect(item.label).toBe("missing");
  });

  it("unknown names in a page list produce no page", () => {
    const item = itemOf(
      analyzeRequest("Pages: zebra, banana."),
      "pagesAndScope"
    );
    expect(item.label).toBe("missing");
  });

  it("listed page names carry exact quotes and positions", () => {
    const text = "Pages: home, shop, about, contact.";
    const item = itemOf(analyzeRequest(text), "pagesAndScope");
    for (const evidence of item.evidence) {
      expect(text.slice(evidence.start, evidence.end)).toBe(evidence.quote);
    }
    expect(item.evidence.map((entry) => entry.quote)).toEqual([
      "home",
      "shop",
      "about",
      "contact",
    ]);
  });

  it("'support and maintenance' stays one support value", () => {
    const item = itemOf(
      analyzeRequest("3 months of support and maintenance after launch."),
      "supportAndMaintenance"
    );
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("3 months of support and maintenance");
  });
});
