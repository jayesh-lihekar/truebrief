import { processReply, ReplyProcessingError } from "../../../engine/reply.js";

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

  try {
    const result = processReply(body);

    return Response.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ReplyProcessingError) {
      return Response.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    console.error("Reply processing error:", error);

    return Response.json(
      { error: "Internal reply processing failure" },
      { status: 500 }
    );
  }
}