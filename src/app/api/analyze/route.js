import { AnalyzeInputSchema } from "../../../shared/schemas.js";
import { analyzeRequestWithAI } from "../../../engine/analyze-ai.js";

export async function POST(request) {
  let body;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const parseResult = AnalyzeInputSchema.safeParse(body);

  if (!parseResult.success) {
    return Response.json(
      {
        error: "Invalid request",
        details: parseResult.error.issues.map((issue) => ({
          code: issue.code,
          path: issue.path,
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  const { requestText, useAI } = parseResult.data;

  try {
    const analysis = await analyzeRequestWithAI(requestText, { useAI });

    return Response.json(analysis, { status: 200 });
  } catch (error) {
    console.error("Analysis error:", error);

    return Response.json(
      { error: "Internal analysis failure" },
      { status: 500 }
    );
  }
}