import { describe, it, expect } from "vitest";

import { POST } from "../../src/app/api/reply/confirm/route.js";
import { analyzeRequest } from "../../src/engine/analyze.js";
import { processReply } from "../../src/engine/reply.js";

function createPendingBriefState() {
  const analysis = analyzeRequest(
    "We need a website for our business."
  );

  const initialState = {
    briefId: analysis.briefId,
    version: analysis.version,
    originalRequest: analysis.sourceSegments.find(
      (source) => source.sourceType === "original"
    ),
    replies: [],
    currentAnalysis: analysis,
    changeHistory: [],
  };

  const pendingResult = processReply({
    briefState: initialState,
    newReply: {
      text: "The project budget is INR 50000.",
    },
  });

  return {
    ...initialState,
    version: pendingResult.analysis.version,
    replies: [pendingResult.reply],
    currentAnalysis: pendingResult.analysis,
    changeHistory: [pendingResult.changeList],
  };
}

function createRequest(body) {
  return { json: async () => body };
}

describe("POST /api/reply/confirm", () => {
  it("accepts a pending reply and returns the revised analysis", async () => {
    const briefState = createPendingBriefState();
    const reply = briefState.replies[0];

    const response = await POST(createRequest({
      briefState,
      briefId: briefState.briefId,
      replyId: reply.replyId,
      matchedFieldId: "budget",
      confirmed: true,
    }));

    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.reply.status).toBe("accepted");
    expect(data.analysis.version).toBe(briefState.version + 1);
    expect(data.analysis.items.find(
      (item) => item.fieldId === "budget"
    ).label).toBe("confirmed");
  });

  it("rejects a pending reply without changing requirements", async () => {
    const briefState = createPendingBriefState();
    const reply = briefState.replies[0];

    const response = await POST(createRequest({
      briefState,
      briefId: briefState.briefId,
      replyId: reply.replyId,
      matchedFieldId: null,
      confirmed: false,
    }));

    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.reply.status).toBe("rejected");
    expect(data.analysis.items).toEqual(
      briefState.currentAnalysis.items
    );
    expect(data.changeList.events).toHaveLength(0);
  });

  it("rejects a field mismatch", async () => {
    const briefState = createPendingBriefState();
    const reply = briefState.replies[0];

    const response = await POST(createRequest({
      briefState,
      briefId: briefState.briefId,
      replyId: reply.replyId,
      matchedFieldId: "deadline",
      confirmed: true,
    }));

    expect(response.status).toBe(400);
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await POST({
      json: async () => {
        throw new SyntaxError("Invalid JSON");
      },
    });

    expect(response.status).toBe(400);
  });

  it("returns 404 for an unknown reply", async () => {
    const briefState = createPendingBriefState();

    const response = await POST(createRequest({
      briefState,
      briefId: briefState.briefId,
      replyId: "reply-not-found",
      matchedFieldId: "budget",
      confirmed: true,
    }));

    expect(response.status).toBe(404);
  });
});