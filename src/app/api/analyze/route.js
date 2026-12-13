import { AnalyzeInputSchema } from "../../../shared/schemas.js";
import { analyzeRequestWithAI } from "../../../engine/analyze-ai.js";
import { analyzeInputMessage } from "../../../shared/input-errors.js";

export async function POST(request) {
  let body;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "The request could not be read. Please try again." },
      { status: 400 }
    );
  }

  const parseResult = AnalyzeInputSchema.safeParse(body);

  if (!parseResult.success) {
    return Response.json({ error: analyzeInputMessage(body) }, { status: 400 });
  }

  const { requestText, useAI } = parseResult.data;

  try {
    const analysis = await analyzeRequestWithAI(requestText, { useAI });

    return Response.json(analysis, { status: 200 });
  } catch (error) {
    console.error("Analysis error:", error);

    return Response.json(
      { error: "Analysis failed. Please try again." },
      { status: 500 }
    );
  }
}