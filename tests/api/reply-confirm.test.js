import { describe, it, expect } from "vitest";

import { POST as submitReply } from "../../src/app/api/reply/route.js";
import { POST as confirmReply } from "../../src/app/api/reply/confirm/route.js";
import { analyzeRequest } from "../../src/engine/analyze.js";

function createBriefState(originalRequest) {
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

function createRequest(body) {
  return { json: async () => body };
}

async function createPendingReply(text, fieldId = "budget") {
  const briefState = createBriefState(
    "We need a website for our business."
  );
  const question = briefState.currentAnalysis.questions.find(
    (item) => item.fieldId === fieldId
  );

  const response = await submitReply(
    createRequest({
      briefState,
      newReply: { text, questionId: question.questionId },
    })
  );
  const data = await response.json();

  const pendingState = {
    ...briefState,
    version: data.analysis.version,
    replies: [...briefState.replies, data.reply],
    currentAnalysis: data.analysis,
    changeHistory: [...briefState.changeHistory, data.changeList],
  };

  return { pendingState, reply: data.reply };
}

describe("POST /api/reply/confirm", () => {
  it("accepts a linked pending reply and then updates the analysis", async () => {
    const { pendingState, reply } = await createPendingReply(
      "The project budget is INR 50000."
    );

    expect(reply.status).toBe("pending_confirmation");

    const response = await confirmReply(
      createRequest({
        briefState: pendingState,
        briefId: pendingState.briefId,
        replyId: reply.replyId,
        matchedFieldId: "budget",
        confirmed: true,
      })
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.reply.status).toBe("accepted");
    expect(data.reply.matchConfirmed).toBe(true);

    const budget = data.analysis.items.find(
      (item) => item.fieldId === "budget"
    );
    expect(budget.label).toBe("confirmed");
    expect(budget.value).toBe("INR 50000");
    expect(data.changeList.events.some(
      (event) => event.fieldId === "budget" && event.changeType === "added"
    )).toBe(true);
  });

  it("rejects a pending reply without changing requirement items", async () => {
    const { pendingState, reply } = await createPendingReply(
      "The project budget is INR 50000."
    );
    const beforeItems = pendingState.currentAnalysis.items;

    const response = await confirmReply(
      createRequest({
        briefState: pendingState,
        briefId: pendingState.briefId,
        replyId: reply.replyId,
        matchedFieldId: null,
        confirmed: false,
      })
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.reply.status).toBe("rejected");
    expect(data.analysis.items).toEqual(beforeItems);
    expect(data.changeList.events).toHaveLength(0);
  });

  it("rejects a confirmation that tries to change a linked question field", async () => {
    const { pendingState, reply } = await createPendingReply(
      "The project budget is INR 50000."
    );

    const response = await confirmReply(
      createRequest({
        briefState: pendingState,
        briefId: pendingState.briefId,
        replyId: reply.replyId,
        matchedFieldId: "deadline",
        confirmed: true,
      })
    );

    expect(response.status).toBe(400);
  });
});
