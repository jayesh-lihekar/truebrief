import { readJson, writeJson } from "./storage.js";

const STORAGE_KEY = "truebrief.savedBriefs.v1";
const MAX_SAVED_BRIEFS = 30;

export function getSavedBriefs() {
  const value = readJson(STORAGE_KEY, []);
  return Array.isArray(value) ? value : [];
}

export function saveSavedBrief(brief) {
  const current = getSavedBriefs();
  const updated = [brief, ...current.filter((item) => item.id !== brief.id)]
    .slice(0, MAX_SAVED_BRIEFS);
  writeJson(STORAGE_KEY, updated);
  return updated;
}

export function deleteSavedBrief(id) {
  const updated = getSavedBriefs().filter((item) => item.id !== id);
  writeJson(STORAGE_KEY, updated);
  return updated;
}