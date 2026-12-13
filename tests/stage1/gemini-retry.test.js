import { describe, it, expect, vi } from "vitest";

const calls = [];
let failFirst = null;
vi.mock("@google/genai", () => ({
  ThinkingLevel: { MINIMAL: "MINIMAL" },
  GoogleGenAI: class {
    constructor() {
      this.models = {
        generateContent: async ({ config }) => {
          calls.push(config);
          if (failFirst && calls.length === 1) throw failFirst;
          return { text: '{"candidates":[]}' };
        },
      };
    }
  },
}));

const { createGeminiClient } = await import("../../src/engine/llm/gemini.js");
const { describeAiError } = await import("../../src/engine/llm/provider.js");
const args = { model: "m", systemInstruction: "s", contents: "c", jsonSchema: {} };

describe("Gemini client", () => {
  it("retries once without the thinking setting after a 400", async () => {
    calls.length = 0;
    failFirst = Object.assign(new Error("INVALID_ARGUMENT: thinking level not supported"), { status: 400 });
    const text = await createGeminiClient("k").generate(args);
    expect(text).toBe('{"candidates":[]}');
    expect(calls).toHaveLength(2);
    expect(calls[0].thinkingConfig).toBeDefined();
    expect(calls[1].thinkingConfig).toBeUndefined();
  });

  it("does not retry other errors", async () => {
    calls.length = 0;
    failFirst = Object.assign(new Error("RESOURCE_EXHAUSTED"), { status: 429 });
    await expect(createGeminiClient("k").generate(args)).rejects.toThrow("RESOURCE_EXHAUSTED");
    expect(calls).toHaveLength(1);
  });

  it("log detail hides any key", () => {
    const detail = describeAiError({ status: 400, message: "bad key AIzaSyA1234567890abcdefghijKLMNOP here" });
    expect(detail).toBe("400 bad key [key] here");
  });
});
