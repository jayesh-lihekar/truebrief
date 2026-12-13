// Gemini provider (server only).
//
// Uses the official Google Gen AI SDK. The API key is read on the server
// and never sent to the browser.

import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

/**
 * Create a minimal client with one method:
 *   generate({ model, systemInstruction, contents, jsonSchema, signal }) -> string
 */
export function createGeminiClient(apiKey) {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generate({ model, systemInstruction, contents, jsonSchema, signal }) {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
          temperature: 0,
          // Extraction needs no long reasoning; thinking made every call
          // slower than the time limit.
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          maxOutputTokens: 2048,
          abortSignal: signal,
        },
      });

      return response.text ?? "";
    },
  };
}
