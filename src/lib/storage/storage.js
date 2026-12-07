/**
 * Safe browser storage helper.
 */

function getStorage() {
  if (typeof window === "undefined" || !window.localStorage) {
    return null;
  }
  return window.localStorage;
}

export function isStorageAvailable() {
  try {
    const storage = getStorage();
    if (!storage) return false;
    const testKey = "__truebrief_storage_test__";
    storage.setItem(testKey, "1");
    storage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function readJson(key, fallbackValue = []) {
  try {
    const storage = getStorage();
    if (!storage) return fallbackValue;
    const raw = storage.getItem(key);
    if (raw === null) return fallbackValue;
    return JSON.parse(raw);
  } catch {
    return fallbackValue;
  }
}

export function writeJson(key, value) {
  const storage = getStorage();
  if (!storage) throw new Error("Browser storage is not available.");
  storage.setItem(key, JSON.stringify(value));
}

export function removeStoredValue(key) {
  const storage = getStorage();
  if (!storage) return;
  storage.removeItem(key);
}
