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
describe("confirmReplyMatch only changes the confirmed field", () => {
  const LIVE_REQUEST =
    "Hi, I need a modern website for my business. It should have a home page, about page, and a contact form. I'll share the logo and content. Please do it quickly and within a reasonable budget.";

  function submitLinked(state, text, fieldId) {
    const question = state.currentAnalysis.questions.find(
      (item) => item.fieldId === fieldId
    );
    const result = processReply({
      briefState: state,
      newReply: { text, questionId: question?.questionId },
    });
    return {
      state: {
        ...state,
        version: result.analysis.version,
        replies: [...state.replies, result.reply],
        currentAnalysis: result.analysis,
        changeHistory: [...state.changeHistory, result.changeList],
      },
      reply: result.reply,
    };
  }

  function applyDecision(state, result) {
    return {
      ...state,
      version: result.analysis.version,
      replies: state.replies.map((entry) =>
        entry.replyId === result.reply.replyId ? result.reply : entry
      ),
      currentAnalysis: result.analysis,
      changeHistory: [...state.changeHistory, result.changeList],
    };
  }

  function itemsExcept(analysis, fieldId) {
    return analysis.items.filter((item) => item.fieldId !== fieldId);
  }

  it("live example: pasted questions accepted for budget change only budget", () => {
    const initial = createBriefState(LIVE_REQUEST);
    const pastedQuestions = initial.currentAnalysis.questions
      .map((question) => question.text)
      .join("\n");

    const { state, reply } = submitLinked(initial, pastedQuestions, "budget");
    const result = decide(state, reply, "budget", true);

    expect(itemsExcept(result.analysis, "budget")).toEqual(
      itemsExcept(state.currentAnalysis, "budget")
    );
    expect(
      result.changeList.events.every((event) => event.fieldId === "budget")
    ).toBe(true);
  });

  it("one accepted reply updates every field it answers (whole conversation)", () => {
    const initial = createBriefState();
    const { state, reply } = submitLinked(
      initial,
      "The deadline is 30 June 2026 and the budget is INR 50000.",
      "deadline"
    );

    const result = decide(state, reply, "deadline", true);
    const after = (fieldId) => result.analysis.items.find((item) => item.fieldId === fieldId);

    expect(after("deadline")).toMatchObject({ label: "confirmed", value: "2026-06-30" });
    expect(after("budget")).toMatchObject({ label: "confirmed", value: "INR 50000" });
    const changed = result.changeList.events.map((event) => event.fieldId);
    expect(changed).toEqual(expect.arrayContaining(["deadline", "budget"]));
    expect(result.analysis.questions.some((q) => ["deadline", "budget"].includes(q.fieldId))).toBe(false);
  });

  it("a pending or rejected reply changes nothing", () => {
    const initial = createBriefState();
    const { state, reply } = submitLinked(initial, "The budget is INR 50000.", "budget");
    expect(state.currentAnalysis.items).toEqual(initial.currentAnalysis.items);
    const result = decide(state, reply, "budget", false);
    expect(result.analysis.items).toEqual(initial.currentAnalysis.items);
  });

  it("an earlier accepted reply keeps its effect when a later reply is accepted", () => {
    const initial = createBriefState();
    const first = submitLinked(initial, "The project budget is INR 50000.", "budget");
    const afterFirst = applyDecision(
      first.state,
      decide(first.state, first.reply, "budget", true)
    );

    const second = submitLinked(
      afterFirst,
      "The deadline is 30 June 2026.",
      "deadline"
    );
    const result = decide(second.state, second.reply, "deadline", true);

    const budget = result.analysis.items.find((item) => item.fieldId === "budget");
    expect(budget.label).toBe("confirmed");
    expect(budget.value).toBe("INR 50000");
    expect(itemsExcept(result.analysis, "deadline")).toEqual(
      itemsExcept(second.state.currentAnalysis, "deadline")
    );
  });
});
