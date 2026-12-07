import { describe, it, expect } from "vitest";

import { POST } from "../../src/app/api/reply/route.js";
import { analyzeRequest } from "../../src/engine/analyze.js";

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

function createRequest(body) {
  return {
    json: async () => body,
  };
}

describe("POST /api/reply", () => {
  it("keeps a reply linked to a clarification question pending", async () => {
    const briefState = createBriefState(
      "We need a website for our business."
    );

    const question = briefState.currentAnalysis.questions.find(
      (item) => item.fieldId === "budget"
    );

    const response = await POST(
      createRequest({
        briefState,
        newReply: {
          text: "The project budget is INR 50000.",
          questionId: question.questionId,
        },
      })
    );

    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.reply.status).toBe("pending_confirmation");
    expect(data.reply.matchConfirmed).toBe(false);
    expect(data.reply.matchedFieldId).toBe("budget");
    expect(data.reply.questionId).toBe(question.questionId);
    expect(data.analysis.version).toBe(briefState.version + 1);
    expect(data.changeList.events).toHaveLength(0);

    const budget = data.analysis.items.find(
      (item) => item.fieldId === "budget"
    );
    expect(budget.label).toBe("missing");
  });

  it("returns a pending reply when no question is linked", async () => {
    const briefState = createBriefState(
      "We need a website for our business."
    );

    const response = await POST(
      createRequest({
        briefState,
        newReply: {
          text: "Okay, noted.",
        },
      })
    );

    expect(response.status).toBe(200);

    const data = await response.json();

    expect(data.reply.status).toBe("pending_confirmation");
    expect(data.analysis.version).toBe(briefState.version + 1);
  });

  it("returns 400 for malformed JSON", async () => {
    const request = {
      json: async () => {
        throw new SyntaxError("Invalid JSON");
      },
    };

    const response = await POST(request);

    expect(response.status).toBe(400);

    const data = await response.json();
    expect(data.error).toBe("Invalid JSON body");
  });

  it("returns 400 for invalid request body", async () => {
    const response = await POST(
      createRequest({
        briefState: {},
        newReply: {},
      })
    );

    expect(response.status).toBe(400);
  });

  it("returns 400 for an unknown question ID", async () => {
    const briefState = createBriefState(
      "We need a website for our business."
    );

    const response = await POST(
      createRequest({
        briefState,
        newReply: {
          text: "Our budget is INR 50000.",
          questionId: "unknown-question",
        },
      })
    );

    expect(response.status).toBe(400);
  });
});