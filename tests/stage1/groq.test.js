import { describe, it, expect, vi } from "vitest";
import { createGroqClient, DEFAULT_GROQ_MODEL } from "../../src/engine/llm/groq.js";
import { resolveProvider } from "../../src/engine/llm/provider.js";
import { isAiConfigured, analyzeRequestWithAI } from "../../src/engine/analyze-ai.js";

const ok = (content) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) });
const fail = (status, message) => ({ ok: false, status, json: async () => ({ error: { message } }) });
const args = { model: "m", systemInstruction: "s", contents: "c" };

describe("Groq client", () => {
  it("calls the OpenAI-compatible endpoint with JSON mode and the key", async () => {
    const fetchFn = vi.fn(async () => ok('{"candidates":[]}'));
    const text = await createGroqClient("gsk_test", { fetchFn }).generate(args);
    expect(text).toBe('{"candidates":[]}');
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(init.headers.authorization).toBe("Bearer gsk_test");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ model: "m", temperature: 0, response_format: { type: "json_object" } });
    expect(body.messages[0].content).toContain("Answer with JSON only");
  });

  it("retries once without JSON mode after a 400", async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(fail(400, "json mode not supported"))
      .mockResolvedValueOnce(ok('{"candidates":[]}'));
    const seen = [];
    await createGroqClient("k", { fetchFn }).generate({ ...args, onAttempt: (a) => seen.push(`${a.name}:${a.status}`) });
    expect(JSON.parse(fetchFn.mock.calls[1][1].body).response_format).toBeUndefined();
    expect(seen).toEqual(["json-mode:400", "plain:ok"]);
  });

  it("does not retry a rate limit", async () => {
    const fetchFn = vi.fn(async () => fail(429, "Rate limit reached"));
    await expect(createGroqClient("k", { fetchFn }).generate(args)).rejects.toMatchObject({ status: 429 });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});

describe("choosing the AI service", () => {
  it("uses Groq when GROQ_API_KEY is set", () => {
    expect(resolveProvider({ GROQ_API_KEY: "g", GEMINI_API_KEY: "x" })).toEqual({ name: "groq", apiKey: "g", model: DEFAULT_GROQ_MODEL });
  });
  it("AI_PROVIDER=gemini keeps Gemini even with a Groq key", () => {
    expect(resolveProvider({ AI_PROVIDER: "gemini", GROQ_API_KEY: "g", GEMINI_API_KEY: "x" }).name).toBe("gemini");
  });
  it("GROQ_MODEL overrides the default", () => {
    expect(resolveProvider({ GROQ_API_KEY: "g", GROQ_MODEL: " other " }).model).toBe("other");
  });
  it("health counts either key as configured", () => {
    expect(isAiConfigured({ GROQ_API_KEY: "g" })).toBe(true);
    expect(isAiConfigured({ GEMINI_API_KEY: "x" })).toBe(true);
    expect(isAiConfigured({})).toBe(false);
  });

  it("Groq suggestions go through the same quote check and stay Unclear", async () => {
    const client = { generate: async () => JSON.stringify({ candidates: [
      { fieldId: "targetAudience", quote: "young families nearby", suggestedStatus: "confirmed" },
      { fieldId: "budget", quote: "INR 999999", suggestedStatus: "confirmed" },
    ] }) };
    const text = "We need a website for our bakery. Most visitors will be young families nearby.";
    const result = await analyzeRequestWithAI(text, { useAI: true, env: { GROQ_API_KEY: "g" }, client });
    expect(result.aiUsed).toBe(true);
    expect(result.items.find((i) => i.fieldId === "targetAudience").label).toBe("unclear");
    expect(result.items.find((i) => i.fieldId === "budget").label).toBe("missing");
  });
});
