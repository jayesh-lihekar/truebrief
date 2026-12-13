// AI-assisted analysis (server only).
//
// Always runs the rules pipeline first. When AI is requested, verified AI
// suggestions are merged in; on any AI failure the rules-only result is
// returned with a short fallback reason.

import { analyzeRequest } from "./analyze.js";
import { mergeAiCandidates } from "./ai-merge.js";
import { requestAiCandidates, AiFallbackError } from "./llm/provider.js";
import { AnalysisResultSchema } from "../shared/schemas.js";

export function isAiConfigured(env = process.env) {
  return Boolean(env.GEMINI_API_KEY && String(env.GEMINI_API_KEY).trim());
}

function fallback(rulesAnalysis, reason) {
  return AnalysisResultSchema.parse({
    ...rulesAnalysis,
    processingMode: "rules_fallback",
    usedAI: false,
    aiUsed: false,
    aiAccepted: 0,
    aiRejected: 0,
    fallbackReason: reason,
    warnings: rulesAnalysis.warnings
      .filter((warning) => !/^AI was requested/.test(warning))
      .concat("AI assist was unavailable. Rules-only analysis was used."),
  });
}

/**
 * options: { useAI, env, client, timeoutMs, analysisId, briefId, version }
 */
export async function analyzeRequestWithAI(requestText, options = {}) {
  const { useAI = false, env, client, timeoutMs, ...analysisOptions } = options;
  const rulesAnalysis = analyzeRequest(requestText, analysisOptions);

  if (!useAI) return rulesAnalysis;

  let aiCandidates;

  try {
    aiCandidates = await requestAiCandidates(requestText, { env, client, timeoutMs });
  } catch (error) {
    const reason = error instanceof AiFallbackError ? error.reason : "ai_error";
    return fallback(rulesAnalysis, reason);
  }

  try {
    const { analysis, aiAccepted, aiRejected } = mergeAiCandidates(
      rulesAnalysis,
      aiCandidates,
      rulesAnalysis.sourceSegments
    );

    return AnalysisResultSchema.parse({
      ...analysis,
      processingMode: "ai_assisted",
      usedAI: true,
      aiUsed: true,
      aiAccepted,
      aiRejected,
      fallbackReason: null,
      warnings: rulesAnalysis.warnings.filter((warning) => !/^AI was requested/.test(warning)),
    });
  } catch {
    return fallback(rulesAnalysis, "schema_mismatch");
  }
}
