// Document text extraction (server only).
//
// Turns an uploaded TXT, PDF or DOCX file into plain text. The text is
// returned in full (never cut); the user reviews it in the request box
// and the normal paste pipeline analyses it.

import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

const TYPES = Object.freeze({
  txt: { mimes: ["text/plain"] },
  pdf: { mimes: ["application/pdf"] },
  docx: {
    mimes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  },
});

// Some browsers send no type, or a generic one; the file signature decides.
const GENERIC_MIMES = new Set(["", "application/octet-stream"]);

export class ExtractError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ExtractError";
    this.status = status;
  }
}

const UNSUPPORTED = () =>
  new ExtractError("Unsupported file. Upload a TXT, PDF or DOCX file.", 415);
const UNREADABLE = (kind) =>
  new ExtractError(`This ${kind} file could not be read. It may be corrupt or protected.`, 422);

function extensionOf(fileName) {
  const match = /\.([a-z0-9]+)$/i.exec(String(fileName ?? ""));
  return match ? match[1].toLowerCase() : "";
}

function startsWith(bytes, signature) {
  return signature.every((byte, index) => bytes[index] === byte);
}

function signatureMatches(extension, bytes) {
  if (extension === "pdf") return startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
  if (extension === "docx") return startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]); // ZIP
  if (extension === "txt") return !bytes.includes(0); // text has no NUL bytes
  return false;
}

/**
 * Normalise line endings like a browser textarea does for pasted text,
 * remove a BOM, collapse long runs of blank lines and trim the ends.
 * No content is removed.
 */
export function normaliseExtractedText(text) {
  return String(text)
    .replace(/^﻿/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function readTxt(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new ExtractError("This text file is not valid UTF-8 text.", 422);
  }
}

async function readPdf(bytes) {
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(bytes));
  } catch (error) {
    if (error?.name === "PasswordException") {
      throw new ExtractError("This PDF is password-protected. Remove the password and try again.", 422);
    }
    throw UNREADABLE("PDF");
  }

  try {
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  } catch {
    throw UNREADABLE("PDF");
  } finally {
    await pdf.loadingTask?.destroy?.().catch?.(() => {});
  }
}

async function readDocx(bytes) {
  try {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    return result.value;
  } catch {
    throw UNREADABLE("Word");
  }
}

/**
 * file: { name, type, bytes: Uint8Array }
 * Returns { text, fileName, charCount } or throws ExtractError.
 */
export async function extractUploadedText(file) {
  const fileName = String(file?.name ?? "").slice(0, 200);
  const bytes = file?.bytes;
  const extension = extensionOf(fileName);
  const type = TYPES[extension];

  if (!type) throw UNSUPPORTED();

  if (!(bytes instanceof Uint8Array)) {
    throw new ExtractError("No file was uploaded.", 400);
  }

  if (bytes.length > MAX_UPLOAD_BYTES) {
    throw new ExtractError("The file is too large. The limit is 2 MB.", 413);
  }

  if (bytes.length === 0) {
    throw new ExtractError("The file is empty.", 422);
  }

  const mime = String(file.type ?? "").toLowerCase().split(";")[0].trim();
  if (!type.mimes.includes(mime) && !GENERIC_MIMES.has(mime)) throw UNSUPPORTED();
  if (!signatureMatches(extension, bytes)) throw UNSUPPORTED();

  const raw =
    extension === "pdf" ? await readPdf(bytes)
      : extension === "docx" ? await readDocx(bytes)
        : await readTxt(bytes);

  const text = normaliseExtractedText(raw);

  if (!text) {
    if (extension === "pdf") {
      throw new ExtractError(
        "This PDF has no selectable text (it may be a scanned image). Paste the text instead.",
        422
      );
    }
    throw new ExtractError("The file is empty.", 422);
  }

  return { text, fileName, charCount: text.length };
}
