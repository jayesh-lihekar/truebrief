"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import {
  BRIEFS_STORAGE_KEY,
  deleteSavedBrief,
  getSavedBriefs,
  saveSavedBrief,
} from "../lib/storage/briefsRepo.js";

const EMPTY_LIST = [];
const listeners = new Set();
let cachedRaw = null;
let cachedList = EMPTY_LIST;

function notify() {
  cachedRaw = null;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener) {
  listeners.add(listener);
  function handleStorage(event) {
    if (!event.key || event.key === BRIEFS_STORAGE_KEY) {
      notify();
    }
  }
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getSnapshot() {
  try {
    const raw = window.localStorage.getItem(BRIEFS_STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedList = getSavedBriefs();
    }
    return cachedList;
  } catch {
    return EMPTY_LIST;
  }
}

function getServerSnapshot() {
  return EMPTY_LIST;
}

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `brief-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function deriveTitle(input) {
  const text =
    input?.title ||
    input?.requestText ||
    input?.briefState?.originalRequest?.text ||
    "";
  const firstSentence = text.split(/[.!?\n]/)[0]?.trim() ?? "";
  if (firstSentence.length > 0 && firstSentence.length <= 64) {
    return firstSentence;
  }
  if (firstSentence.length > 64) {
    return `${firstSentence.slice(0, 61).trim()}...`;
  }
  return "Untitled request";
}

export function useSavedBriefs() {
  const briefs = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );
  const [storageError, setStorageError] = useState("");

  const saveBrief = useCallback((input, customTitle) => {
    try {
      const briefState = input?.briefState || (input?.currentAnalysis ? input : null);
      const analysis = input?.analysis || briefState?.currentAnalysis || null;
      const requestText =
        input?.requestText || briefState?.originalRequest?.text || "";
      const id =
        briefState?.briefId || input?.briefId || input?.id || createId();

      const record = {
        id,
        briefId: id,
        title: customTitle || deriveTitle({ ...input, requestText, briefState }),
        version: briefState?.version ?? analysis?.version ?? 1,
        requestText,
        analysis,
        briefState,
        savedAt: new Date().toISOString(),
      };

      saveSavedBrief(record);
      notify();
      setStorageError("");
      return record;
    } catch {
      setStorageError(
        "This browser could not save the brief. Check local storage settings."
      );
      return null;
    }
  }, []);

  const removeBrief = useCallback((id) => {
    try {
      deleteSavedBrief(id);
      notify();
      setStorageError("");
    } catch {
      setStorageError("The saved brief could not be deleted.");
    }
  }, []);

  return {
    briefs,
    savedBriefs: briefs,
    isLoaded: true,
    storageError,
    saveBrief,
    removeBrief,
  };
}
