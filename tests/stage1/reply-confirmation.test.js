import { describe, it, expect } from "vitest";

import { analyzeRequest } from "../../src/engine/analyze.js";
import {
  processReply,
  confirmReplyMatch,
  ReplyProcessingError,
} from "../../src/engine/reply.js";

function createBriefState(originalRequest = "We need a website for our business.") {
  const analysis = analyzeRequest(originalRequest);

  return {
    briefId: analysis.briefId,
    version: analysis.version,
    originalRequest: analysis.sourceSegments.find(
      (source) => source.sourceType === "original"
    ),
    replies: [],
    currentAnalysis: analysis,
    changeHistory: [],
  };
}

function createPendingBudgetReply() {
  const initialState = createBriefState();

  const pendingResult = processReply({
    briefState: initialState,
    newReply: {
      text: "The project budget is INR 50000.",
    },
  });

  const pendingState = {
    ...initialState,
    version: pendingResult.analysis.version,
    replies: [pendingResult.reply],
    currentAnalysis: pendingResult.analysis,
    changeHistory: [pendingResult.changeList],
  };

  return {
    initialState,
    pendingState,
    pendingReply: pendingResult.reply,
  };
}

function decide(state, reply, matchedFieldId, confirmed) {
  return confirmReplyMatch({
    briefState: state,
    briefId: state.briefId,
    replyId: reply.replyId,
    matchedFieldId: confirmed ? matchedFieldId : null,
    confirmed,
  });
}

describe("confirmReplyMatch", () => {
  it("accepts a pending reply and re-runs the analysis", () => {
    const { pendingState, pendingReply } = createPendingBudgetReply();

    const result = decide(
      pendingState,
      pendingReply,
      "budget",
      true
    );

    expect(result.reply.status).toBe("accepted");
    expect(result.reply.matchConfirmed).toBe(true);
    expect(result.reply.matchedFieldId).toBe("budget");
    expect(result.analysis.version).toBe(pendingState.version + 1);

    const budget = result.analysis.items.find(
      (item) => item.fieldId === "budget"
    );

    expect(budget.label).toBe("confirmed");
    expect(budget.value).toBe("INR 50000");

    const event = result.changeList.events.find(
      (item) => item.fieldId === "budget"
    );
    expect(event?.changeType).toBe("added");
  });

  it("rejects a pending reply without changing requirement items", () => {
    const { pendingState, pendingReply } = createPendingBudgetReply();
    const beforeItems = pendingState.currentAnalysis.items;

    const result = decide(
      pendingState,
      pendingReply,
      "budget",
      false
    );

    expect(result.reply.status).toBe("rejected");
    expect(result.reply.matchConfirmed).toBe(false);
    expect(result.analysis.version).toBe(pendingState.version + 1);
    expect(result.analysis.items).toEqual(beforeItems);
    expect(result.changeList.events).toHaveLength(0);
  });

  it("rejects confirmation when the detected field differs from the selected field", () => {
    const { pendingState, pendingReply } = createPendingBudgetReply();

    expect(() =>
      decide(pendingState, pendingReply, "deadline", true)
    ).toThrow(ReplyProcessingError);

    try {
      decide(pendingState, pendingReply, "deadline", true);
    } catch (error) {
      expect(error.statusCode).toBe(400);
    }
  });

  it("returns 404 when the reply does not belong to the brief", () => {
    const { pendingState } = createPendingBudgetReply();

    expect(() =>
      confirmReplyMatch({
        briefState: pendingState,
        briefId: pendingState.briefId,
        replyId: "reply-does-not-exist",
        matchedFieldId: "budget",
        confirmed: true,
      })
    ).toThrow(ReplyProcessingError);

    try {
      confirmReplyMatch({
        briefState: pendingState,
        briefId: pendingState.briefId,
        replyId: "reply-does-not-exist",
        matchedFieldId: "budget",
        confirmed: true,
      });
    } catch (error) {
      expect(error.statusCode).toBe(404);
    }
  });

  it("prevents a decided reply from being decided a second time", () => {
    const { pendingState, pendingReply } = createPendingBudgetReply();

    const firstDecision = decide(
      pendingState,
      pendingReply,
      "budget",
      true
    );

    const decidedState = {
      ...pendingState,
      version: firstDecision.analysis.version,
      replies: [firstDecision.reply],
      currentAnalysis: firstDecision.analysis,
      changeHistory: [
        ...pendingState.changeHistory,
        firstDecision.changeList,
      ],
    };

    expect(() =>
      decide(decidedState, firstDecision.reply, "budget", false)
    ).toThrow(ReplyProcessingError);

    try {
      decide(decidedState, firstDecision.reply, "budget", false);
    } catch (error) {
      expect(error.statusCode).toBe(409);
    }
  });
});