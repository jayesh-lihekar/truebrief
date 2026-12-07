import { describe, it, expect } from "vitest";

import { analyzeRequest } from "../../src/engine/analyze.js";
import {
  processReply,
  confirmReplyMatch,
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
  it("keeps a linked reply pending until the user explicitly accepts it", () => {
    const state = createBriefState(
      "We need a website for our business."
    );

    const budgetQuestion = state.currentAnalysis.questions.find(
      (question) => question.fieldId === "budget"
    );

    expect(budgetQuestion).toBeTruthy();

    const pendingResult = processReply({
      briefState: state,
      newReply: {
        text: "The project budget is INR 50000.",
        questionId: budgetQuestion.questionId,
      },
    });

    expect(pendingResult.reply.status).toBe("pending_confirmation");
    expect(pendingResult.reply.matchConfirmed).toBe(false);
    expect(pendingResult.reply.matchedFieldId).toBe("budget");
    expect(pendingResult.reply.questionId).toBe(budgetQuestion.questionId);
    expect(pendingResult.analysis.version).toBe(state.version + 1);
    expect(pendingResult.changeList.events).toHaveLength(0);

    const pendingState = {
      ...state,
      version: pendingResult.analysis.version,
      replies: [pendingResult.reply],
      currentAnalysis: pendingResult.analysis,
      changeHistory: [pendingResult.changeList],
    };

    const pendingBudget = pendingState.currentAnalysis.items.find(
      (item) => item.fieldId === "budget"
    );
    expect(pendingBudget.label).toBe("missing");

    const acceptedResult = confirmReplyMatch({
      briefState: pendingState,
      briefId: pendingState.briefId,
      replyId: pendingResult.reply.replyId,
      matchedFieldId: "budget",
      confirmed: true,
    });

    expect(acceptedResult.reply.status).toBe("accepted");
    expect(acceptedResult.reply.matchConfirmed).toBe(true);
    expect(acceptedResult.analysis.version).toBe(pendingState.version + 1);

    const acceptedBudget = acceptedResult.analysis.items.find(
      (item) => item.fieldId === "budget"
    );
    expect(acceptedBudget.label).toBe("confirmed");
    expect(acceptedBudget.value).toBe("INR 50000");

    const event = acceptedResult.changeList.events.find(
      (item) => item.fieldId === "budget"
    );
    expect(event?.changeType).toBe("added");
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