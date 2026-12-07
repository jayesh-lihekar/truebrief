import { readJson, writeJson } from "./storage.js";

export const BRIEFS_STORAGE_KEY = "truebrief.savedBriefs.v1";
const MAX_SAVED_BRIEFS = 30;

export function getSavedBriefs() {
  const value = readJson(BRIEFS_STORAGE_KEY, []);
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item === "object");
}

export function saveSavedBrief(brief) {
  const current = getSavedBriefs();
  const id = brief?.id || brief?.briefId;
  const normalized = { ...brief, id };
  const updated = [
    normalized,
    ...current.filter((item) => (item.id || item.briefId) !== id),
  ].slice(0, MAX_SAVED_BRIEFS);
  writeJson(BRIEFS_STORAGE_KEY, updated);
  return updated;
}

export function deleteSavedBrief(id) {
  const updated = getSavedBriefs().filter(
    (item) => (item.id || item.briefId) !== id
  );
  writeJson(BRIEFS_STORAGE_KEY, updated);
  return updated;
}
