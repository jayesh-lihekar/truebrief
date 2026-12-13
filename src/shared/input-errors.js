// Plain messages for bad input. Validation details stay on the server.

import { MAX_INPUT_CHARS } from "./constants.js";

export const EMPTY_REQUEST_MESSAGE = "Please paste a client request before analyzing.";
export const REQUEST_TOO_LONG_MESSAGE =
  `The request is too long. Please keep it under ${MAX_INPUT_CHARS.toLocaleString("en-US")} characters.`;

// Message for a bad text value (request or reply).
export function textInputMessage(value, emptyMessage) {
  if (typeof value !== "string" || value.trim().length === 0) return emptyMessage;
  if (value.length > MAX_INPUT_CHARS) {
    return `The text is too long. Please keep it under ${MAX_INPUT_CHARS.toLocaleString("en-US")} characters.`;
  }
  return null;
}

export function analyzeInputMessage(body) {
  const text = body?.requestText;
  if (typeof text === "string" && text.length > MAX_INPUT_CHARS) return REQUEST_TOO_LONG_MESSAGE;
  return textInputMessage(text, EMPTY_REQUEST_MESSAGE) ??
    "The request could not be read. Please try again.";
}
