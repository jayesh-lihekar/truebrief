import { describe, it, expect } from "vitest";

import { POST as analyze } from "../../src/app/api/analyze/route.js";
import { POST as submitReply } from "../../src/app/api/reply/route.js";
import { POST as confirmReply } from "../../src/app/api/reply/confirm/route.js";
import { analyzeRequest } from "../../src/engine/analyze.js";
import { parseSavedBriefState } from "../../src/shared/saved-brief.js";

function jsonRequest(body) {
  return { json: async () => body };
}

async function analyzeText(requestText) {
  const response = await analyze(jsonRequest({ requestText }));
  return { status: response.status, data: await response.json() };
}

describe("bad input never crashes /api/analyze", () => {
  it.each([
    ["empty", "", "Please paste a client request before analyzing."],
    ["whitespace only", "   \n\t  ", "Please paste a client request before analyzing."],
    ["over 3000 characters", "a".repeat(3001), "The request is too long. Please keep it under 3,000 characters."],
  ])("%s gives a clear 400 with a plain message", async (_name, text, message) => {
    const { status, data } = await analyzeText(text);
    expect(status).toBe(400);
    expect(data).toEqual({ error: message });
  });

  it.each([
    ["emoji", "We need a website \u{1F370}\u{1F370} for our bakery \u{1F389}. Budget is INR 50000."],
    ["non-English", "हमें एक वेबसाइट चाहिए। Budget is INR 50000."],
    ["a very long single word", `We need ${"x".repeat(2500)} website.`],
    ["HTML and script tags", "<script>alert('x')</script><b>We need a website</b> <img src=x onerror=alert(1)>"],
    ["exactly 3000 characters", "We need a website. ".repeat(158).slice(0, 3000)],
  ])("%s gives a safe 200 result with 13 items", async (_name, text) => {
    const { status, data } = await analyzeText(text);
    expect(status).toBe(200);
    expect(data.items).toHaveLength(13);
    expect(data.sourceSegments[0].text).toBe(text);
  });

  it("evidence quotes for HTML input are exact substrings, not rendered HTML", async () => {
    const text = "<b>Budget is INR 50000</b>";
    const { data } = await analyzeText(text);
    for (const item of data.items) {
      for (const evidence of item.evidence) {
        expect(text.slice(evidence.start, evidence.end)).toBe(evidence.quote);
      }
    }
  });

  it("a non-JSON body gives 400, not a crash", async () => {
    const response = await analyze({ json: async () => { throw new SyntaxError("bad"); } });
    expect(response.status).toBe(400);
  });
});

describe("reply routes reject broken state safely", () => {
  it("a corrupted brief state gives 400, not 500", async () => {
    const response = await submitReply(jsonRequest({ briefState: { nonsense: true }, newReply: { text: "Hi" } }));
    expect(response.status).toBe(400);
  });

  it("accepting the same reply twice has no extra effect", async () => {
    const analysis = analyzeRequest("We need a website.");
    let state = {
      briefId: analysis.briefId, version: analysis.version, originalRequest: analysis.sourceSegments[0],
      replies: [], currentAnalysis: analysis, changeHistory: [],
    };
    const submitted = await (await submitReply(jsonRequest({ briefState: state, newReply: { text: "Budget is INR 50000." } }))).json();
    state = { ...state, version: submitted.analysis.version, replies: [submitted.reply], currentAnalysis: submitted.analysis };

    const body = { briefState: state, briefId: state.briefId, replyId: submitted.reply.replyId, matchedFieldId: "budget", confirmed: true };
    const first = await confirmReply(jsonRequest(body));
    expect(first.status).toBe(200);
    const accepted = await first.json();

    const acceptedState = { ...state, version: accepted.analysis.version, replies: [accepted.reply], currentAnalysis: accepted.analysis };
    const second = await confirmReply(jsonRequest({ ...body, briefState: acceptedState }));
    expect(second.status).toBe(409);
  });
});

describe("parseSavedBriefState (for saved data in localStorage)", () => {
  const analysis = analyzeRequest("We need a website.");
  const valid = {
    briefId: analysis.briefId, version: analysis.version, originalRequest: analysis.sourceSegments[0],
    replies: [], currentAnalysis: analysis, changeHistory: [],
  };

  it("accepts a valid saved brief", () => {
    expect(parseSavedBriefState(JSON.stringify(valid))?.briefId).toBe(valid.briefId);
  });

  it.each([
    ["broken JSON", "{ not json"],
    ["an old format", JSON.stringify({ analysis: { items: [] } })],
    ["a tampered quote", JSON.stringify({
      ...valid,
      currentAnalysis: {
        ...analysis,
        items: analysis.items.map((item) => item.label === "confirmed"
          ? { ...item, evidence: item.evidence.map((e) => ({ ...e, quote: "fake" })) } : item),
      },
    })],
    ["null", "null"],
    ["empty", ""],
  ])("falls back to null for %s", (_name, raw) => {
    expect(parseSavedBriefState(raw)).toBeNull();
  });
});
