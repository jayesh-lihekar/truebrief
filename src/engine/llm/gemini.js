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

/**
 * Create a minimal client with one method:
 *   generate({ model, systemInstruction, contents, jsonSchema, signal }) -> string
 */
export function createGeminiClient(apiKey) {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generate({ model, systemInstruction, contents, jsonSchema, signal }) {
      const request = (withThinkingSetting) =>
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
            temperature: 0,
            // Extraction needs no long reasoning; thinking made every call
            // slower than the time limit.
            ...(withThinkingSetting
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
              : {}),
            maxOutputTokens: 2048,
            abortSignal: signal,
          },
        });

      let response;
      try {
        response = await request(true);
      } catch (error) {
        // Some models reject this thinking setting (400 Bad Request). Try
        // once more without it instead of giving up on AI assist.
        if (!isBadRequest(error) || signal?.aborted) throw error;
        response = await request(false);
      }

      return response.text ?? "";
    },
  };
}
