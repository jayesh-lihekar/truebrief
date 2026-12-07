import { describe, it, expect } from "vitest";

import { analyzeRequest } from "../../src/engine/analyze.js";
import {
  processReply,
  ReplyProcessingError,
} from "../../src/engine/reply.js";

function createBriefState(originalRequest) {
  const analysis = analyzeRequest(originalRequest);

  return {
    briefId: analysis.briefId,
    version: analysis.version,
    originalRequest: analysis.sourceSegments.find((source) => source.sourceType === "original"),
    replies: [],
    currentAnalysis: analysis,
    changeHistory: [],
  };
}

describe("processReply", () => {
  it("accepts a reply linked to an existing question", () => {
    const state = createBriefState(
      "We need a website for our business."
    );

    const budgetQuestion = state.currentAnalysis.questions.find(
      (question) => question.fieldId === "budget"
    );

    expect(budgetQuestion).toBeTruthy();

    const result = processReply({
      briefState: state,
      newReply: {
        text: "The project budget is INR 50000.",
        questionId: budgetQuestion.questionId,
      },
    });

    expect(result.reply.status).toBe("accepted");
    expect(result.reply.matchConfirmed).toBe(true);
    expect(result.reply.matchedFieldId).toBe("budget");

    expect(result.analysis.version).toBe(state.version + 1);
    expect(result.analysis.briefId).toBe(state.briefId);

    const budget = result.analysis.items.find(
      (item) => item.fieldId === "budget"
    );

    expect(budget.label).toBe("confirmed");
    expect(budget.value).toBe("INR 50000");
  });

  it("creates an added event when a missing field becomes confirmed", () => {
    const state = createBriefState(
      "We need a website for our business."
    );

    const question = state.currentAnalysis.questions.find(
      (item) => item.fieldId === "budget"
    );

    const result = processReply({
      briefState: state,
      newReply: {
        text: "The project budget is INR 50000.",
        questionId: question.questionId,
      },
    });

    const event = result.changeList.events.find(
      (item) => item.fieldId === "budget"
    );

    expect(event).toBeTruthy();
    expect(event.changeType).toBe("added");
    expect(event.beforeLabel).toBe("missing");
    expect(event.afterLabel).toBe("confirmed");
  });

  it("keeps an unlinked reply pending confirmation", () => {
    const state = createBriefState(
      "We need a website for our business."
    );

    const result = processReply({
      briefState: state,
      newReply: {
        text: "Okay, noted.",
      },
    });

    expect(result.reply.status).toBe("pending_confirmation");
    expect(result.reply.matchConfirmed).toBe(false);

    expect(result.analysis.version).toBe(state.version + 1);
    expect(result.changeList.events).toHaveLength(0);
  });

  it("infers a possible field but does not auto-accept an unlinked reply", () => {
    const state = createBriefState(
      "We need a website for our business."
    );

    const result = processReply({
      briefState: state,
      newReply: {
        text: "The project budget is INR 50000.",
      },
    });

    expect(result.reply.matchedFieldId).toBe("budget");
    expect(result.reply.matchConfirmed).toBe(false);
    expect(result.reply.status).toBe("pending_confirmation");

    const budget = result.analysis.items.find(
      (item) => item.fieldId === "budget"
    );

    expect(budget.label).toBe("missing");
  });

  it("rejects an unknown question ID", () => {
    const state = createBriefState(
      "We need a website for our business."
    );

    expect(() =>
      processReply({
        briefState: state,
        newReply: {
          text: "Our budget is INR 50000.",
          questionId: "question-does-not-exist",
        },
      })
    ).toThrow(ReplyProcessingError);
  });

  it("rejects a mismatched brief version", () => {
    const state = createBriefState(
      "We need a website for our business."
    );

    state.version += 1;

    expect(() =>
      processReply({
        briefState: state,
        newReply: {
          text: "Okay.",
        },
      })
    ).toThrow(ReplyProcessingError);
  });
});