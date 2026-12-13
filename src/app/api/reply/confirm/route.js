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
      { error: "The reply could not be read. Please try again." },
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
      { error: "The reply decision could not be saved. Please try again." },
      { status: 500 }
    );
  }
}