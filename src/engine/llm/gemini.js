// Gemini provider (server only).
//
// Uses the official Google Gen AI SDK. The API key is read on the server
// and never sent to the browser.

import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export function isBadRequest(error) {
  const status = Number(error?.status ?? error?.code);
  return status === 400 || /INVALID_ARGUMENT/.test(String(error?.message ?? ""));
}

// Gemini models differ in which settings they accept. Each attempt is
// simpler than the one before; a 400 Bad Request moves to the next one.
// Thinking is switched off where possible, because it made answers slower
// than the time limit. Without the strict schema the answer is still
// checked with Zod by the caller.
export const ATTEMPTS = Object.freeze([
  { name: "thinking-level", thinking: { thinkingLevel: ThinkingLevel.MINIMAL }, schema: true },
  { name: "thinking-budget", thinking: { thinkingBudget: 0 }, schema: true },
  { name: "no-schema", thinking: { thinkingBudget: 0 }, schema: false },
  { name: "plain", thinking: null, schema: false },
]);

const SCHEMA_HINT =
  'Answer with JSON only, in this shape: {"candidates":[{"fieldId":"...","quote":"...",' +
  '"suggestedStatus":"confirmed|unclear","value":"...","note":"..."}]}. value and note are optional.';

/**
 * Create a minimal client with one method:
 *   generate({ model, systemInstruction, contents, jsonSchema, signal, onAttempt }) -> string
 * onAttempt({ name, ms, status, message }) is called after each try, for logs.
 */
export function createGeminiClient(apiKey) {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generate({ model, systemInstruction, contents, jsonSchema, signal, onAttempt }) {
      let lastError;
      for (const attempt of ATTEMPTS) {
        const startedAt = Date.now();
        try {
          const response = await ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction: attempt.schema
                ? systemInstruction
                : `${systemInstruction}\n${SCHEMA_HINT}`,
              responseMimeType: "application/json",
              ...(attempt.schema ? { responseJsonSchema: jsonSchema } : {}),
              ...(attempt.thinking ? { thinkingConfig: attempt.thinking } : {}),
              temperature: 0,
              maxOutputTokens: 2048,
              abortSignal: signal,
            },
          });
          onAttempt?.({ name: attempt.name, ms: Date.now() - startedAt, status: "ok" });
          return response.text ?? "";
        } catch (error) {
          onAttempt?.({
            name: attempt.name,
            ms: Date.now() - startedAt,
            status: error?.status ?? error?.code ?? "error",
            message: String(error?.message ?? ""),
          });
          lastError = error;
          if (!isBadRequest(error) || signal?.aborted) throw error;
        }
      }
      throw lastError;
    },
  };
}
