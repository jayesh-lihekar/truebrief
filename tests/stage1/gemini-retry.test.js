import { describe, it, expect, vi } from "vitest";

const calls = [];
let failures = [];
vi.mock("@google/genai", () => ({
  ThinkingLevel: { MINIMAL: "MINIMAL" },
  GoogleGenAI: class {
    constructor() {
      this.models = {
        generateContent: async ({ config }) => {
          calls.push(config);
          const failure = failures[calls.length - 1];
          if (failure) throw failure;
          return { text: '{"candidates":[]}' };
        },
      };
    }
  },
}));

const { createGeminiClient } = await import("../../src/engine/llm/gemini.js");
const { describeAiError, resolveTimeoutMs, DEFAULT_AI_TIMEOUT_MS } = await import("../../src/engine/llm/provider.js");
const args = { model: "m", systemInstruction: "s", contents: "c", jsonSchema: { type: "object" } };
const bad = (text) => Object.assign(new Error(`INVALID_ARGUMENT: ${text}`), { status: 400 });

describe("Gemini client fallbacks", () => {
  it("first try: thinking level off with the strict schema", async () => {
    calls.length = 0;
    failures = [];
    await createGeminiClient("k").generate(args);
    expect(calls).toHaveLength(1);
    expect(calls[0].thinkingConfig).toEqual({ thinkingLevel: "MINIMAL" });
    expect(calls[0].responseJsonSchema).toEqual({ type: "object" });
  });

  it("on 400 tries thinkingBudget 0, then without the schema, then plain", async () => {
    calls.length = 0;
    failures = [bad("thinking level"), bad("thinking budget"), bad("schema")];
    const seen = [];
    const text = await createGeminiClient("k").generate({ ...args, onAttempt: (a) => seen.push(`${a.name}:${a.status}`) });
    expect(text).toBe('{"candidates":[]}');
    expect(calls).toHaveLength(4);
    expect(calls[1].thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(calls[2].responseJsonSchema).toBeUndefined();
    expect(calls[2].systemInstruction).toContain("Answer with JSON only");
    expect(calls[3].thinkingConfig).toBeUndefined();
    expect(seen).toEqual(["thinking-level:400", "thinking-budget:400", "no-schema:400", "plain:ok"]);
  });

  it("does not retry other errors such as quota", async () => {
    calls.length = 0;
    failures = [Object.assign(new Error("RESOURCE_EXHAUSTED"), { status: 429 })];
    await expect(createGeminiClient("k").generate(args)).rejects.toThrow("RESOURCE_EXHAUSTED");
    expect(calls).toHaveLength(1);
  });

  it("log detail hides any key", () => {
    expect(describeAiError({ status: 400, message: "bad key AIzaSyA1234567890abcdefghijKLMNOP here" })).toBe("400 bad key [key] here");
  });
});

describe("AI_TIMEOUT_MS", () => {
  it.each([
    [undefined, DEFAULT_AI_TIMEOUT_MS],
    ["20000", 20000],
    ["abc", DEFAULT_AI_TIMEOUT_MS],
    ["500", 2000],
    ["999999", 60000],
  ])("%s gives %i ms", (value, expected) => {
    expect(resolveTimeoutMs({ AI_TIMEOUT_MS: value })).toBe(expected);
  });
});
