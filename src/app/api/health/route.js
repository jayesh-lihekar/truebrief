import { connection } from "next/server";

import { isAiConfigured } from "../../../engine/analyze-ai.js";

// aiConfigured tells the UI whether the "AI assist" toggle can be enabled.
// It never reveals the key itself.
export async function GET() {
  // Read the environment at request time, not at build time.
  await connection();
  return Response.json({ ok: true, aiConfigured: isAiConfigured() });
}
