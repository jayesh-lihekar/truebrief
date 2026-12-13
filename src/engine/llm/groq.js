// Groq provider (server only), through its OpenAI-compatible API.
//
// Same contract as the Gemini client: generate(...) returns the model's JSON
// text. The key is read on the server and never sent to the browser.

export const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
// Override with GROQ_MODEL when Groq renames or retires a model.
export const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";

const SCHEMA_HINT =
  'Answer with JSON only, in this shape: {"candidates":[{"fieldId":"...","quote":"...",' +
  '"suggestedStatus":"confirmed|unclear","value":"...","note":"..."}]}. value and note are optional.';

class GroqHttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "GroqHttpError";
    this.status = status;
  }
}

/**
 * generate({ model, systemInstruction, contents, signal, onAttempt }) -> string
 * First asks for JSON mode; if Groq rejects that for the model (400), tries
 * once more without it. The answer is still checked with Zod by the caller.
 */
export function createGroqClient(apiKey, { baseUrl = GROQ_BASE_URL, fetchFn = fetch } = {}) {
  async function call({ model, systemInstruction, contents, signal }, jsonMode) {
    const response = await fetchFn(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 2048,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: `${systemInstruction}\n${SCHEMA_HINT}` },
          { role: "user", content: contents },
        ],
      }),
      signal,
    });

    if (!response.ok) {
      let message = "";
      try {
        const payload = await response.json();
        message = payload?.error?.message ?? "";
      } catch {
        message = "";
      }
      throw new GroqHttpError(response.status, message || `HTTP ${response.status}`);
    }

    const payload = await response.json();
    return payload?.choices?.[0]?.message?.content ?? "";
  }

  return {
    async generate(args) {
      for (const [name, jsonMode] of [["json-mode", true], ["plain", false]]) {
        const startedAt = Date.now();
        try {
          const text = await call(args, jsonMode);
          args.onAttempt?.({ name, ms: Date.now() - startedAt, status: "ok" });
          return text;
        } catch (error) {
          args.onAttempt?.({
            name,
            ms: Date.now() - startedAt,
            status: error?.status ?? "error",
            message: String(error?.message ?? ""),
          });
          if (error?.status !== 400 || !jsonMode || args.signal?.aborted) throw error;
        }
      }
      throw new Error("unreachable");
    },
  };
}
