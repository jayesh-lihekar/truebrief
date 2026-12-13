// Safe reading of a saved brief (for example from localStorage).
//
// Corrupted, old-format or tampered data never reaches the app: anything
// that is not valid JSON, or does not pass BriefStateSchema (including the
// exact-quote checks), returns null so the caller can fall back to empty.

import { BriefStateSchema } from "./schemas.js";

export function parseSavedBriefState(raw) {
  if (typeof raw !== "string" || raw.trim() === "") return null;

  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }

  const result = BriefStateSchema.safeParse(value);
  return result.success ? result.data : null;
}
