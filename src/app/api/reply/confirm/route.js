import {
  confirmReplyMatch,
  ReplyProcessingError,
} from "../../../../engine/reply.js";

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
    const result = confirmReplyMatch(body);
    return Response.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ReplyProcessingError) {
      return Response.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    console.error("Reply confirmation error:", error);

    return Response.json(
      { error: "Internal reply confirmation failure" },
      { status: 500 }
    );
  }
}