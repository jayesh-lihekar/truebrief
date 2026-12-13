import {
  extractUploadedText,
  ExtractError,
  MAX_UPLOAD_BYTES,
} from "../../../engine/extract/index.js";

// Accepts one file as multipart form data (field name "file") and returns
// { text, fileName, charCount }. The text is not analysed here: the UI puts
// it into the request box so the user can review it first.
export async function POST(request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) {
    return Response.json({ error: "The file is too large. The limit is 2 MB." }, { status: 413 });
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Send the file as multipart form data." }, { status: 400 });
  }

  const file = form.get("file");
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
    return Response.json({ error: "No file was uploaded." }, { status: 400 });
  }

  try {
    const result = await extractUploadedText({
      name: file.name,
      type: file.type,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
    return Response.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ExtractError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error("Extract error:", error);
    return Response.json({ error: "The file could not be processed." }, { status: 500 });
  }
}
