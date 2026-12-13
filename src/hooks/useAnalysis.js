"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { analyzeRequest } from "../lib/api/client.js";
import { MAX_INPUT_CHARS } from "../shared/constants.js";
import { validateBriefState } from "../shared/saved-brief.js";
import { EMPTY_REQUEST_MESSAGE } from "../shared/input-errors.js";

const STORAGE_KEY = "truebrief.activeBrief.v1";
const EMPTY_DRAFT = Object.freeze({ briefState: null, requestText: "" });
let cachedRaw;
let cachedDraft = EMPTY_DRAFT;
let memoryDraft = EMPTY_DRAFT;
const listeners = new Set();

function getDraftSnapshot() {
  if (typeof window === "undefined") return EMPTY_DRAFT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      if (!raw) {
        cachedDraft = EMPTY_DRAFT;
      } else {
        const saved = JSON.parse(raw);
        cachedDraft = {
          briefState: validateBriefState(saved?.briefState),
          requestText: typeof saved?.requestText === "string"
            ? saved.requestText.slice(0, MAX_INPUT_CHARS)
            : "",
        };
      }
      memoryDraft = cachedDraft;
    }
    return cachedDraft;
  } catch {
    return memoryDraft;
  }
}

function subscribeDraft(listener) {
  listeners.add(listener);
  const onStorage = (event) => {
    if (!event.key || event.key === STORAGE_KEY) {
      cachedRaw = undefined;
      listeners.forEach((notify) => notify());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getServerDraftSnapshot() {
  return EMPTY_DRAFT;
}

function writeDraft(update) {
  const previous = getDraftSnapshot();
  const next = typeof update === "function" ? update(previous) : update;
  const normalized = {
    briefState: next?.briefState?.currentAnalysis ? next.briefState : null,
    requestText: String(next?.requestText ?? "").slice(0, MAX_INPUT_CHARS),
  };
  memoryDraft = normalized;
  cachedDraft = normalized;
  try {
    if (normalized.briefState || normalized.requestText) {
      const raw = JSON.stringify({ ...normalized, savedAt: new Date().toISOString() });
      window.localStorage.setItem(STORAGE_KEY, raw);
      cachedRaw = raw;
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
      cachedRaw = null;
    }
  } catch {
    cachedRaw = undefined;
  }
  listeners.forEach((notify) => notify());
}

function waitMinimum(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function prefersReducedMotion() {
  return typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
}

export function buildBriefStateFromAnalysis(analysis, fallbackText = "") {
  const originalSource = analysis.sourceSegments?.find(
    (source) => source.sourceType === "original"
  ) ?? {
    sourceId: "source-original",
    sourceType: "original",
    sequence: 0,
    text: fallbackText,
    acceptedForAnalysis: true,
  };

  return {
    briefId: analysis.briefId,
    version: analysis.version ?? 1,
    originalRequest: originalSource,
    replies: [],
    currentAnalysis: analysis,
    changeHistory: [],
  };
}

export function useAnalysis() {
  const draft = useSyncExternalStore(
    subscribeDraft,
    getDraftSnapshot,
    getServerDraftSnapshot
  );
  const requestText = draft.requestText;
  const briefState = draft.briefState;
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const setBriefState = useCallback((update) => {
    writeDraft((previous) => ({
      ...previous,
      briefState: typeof update === "function" ? update(previous.briefState) : update,
    }));
  }, []);

  const updateRequestText = useCallback((nextText) => {
    writeDraft((previous) => ({
      ...previous,
      requestText: String(nextText ?? "").slice(0, MAX_INPUT_CHARS),
    }));
    setError("");
  }, []);

  const clearRequest = useCallback(() => {
    writeDraft((previous) => ({ ...previous, requestText: "" }));
    setError("");
  }, []);

  const analyze = useCallback(async (overrideText, options = {}) => {
    if (isLoading) return null;
    const originalText = typeof overrideText === "string" ? overrideText : requestText;
    if (!originalText.trim()) {
      setError(EMPTY_REQUEST_MESSAGE);
      return null;
    }
    setIsLoading(true);
    setError("");
    try {
      const minWait = prefersReducedMotion() ? 0 : 420;
      const [result] = await Promise.all([
        analyzeRequest(originalText, { useAI: Boolean(options.useAI) }),
        minWait > 0 ? waitMinimum(minWait) : Promise.resolve(),
      ]);
      setBriefState(buildBriefStateFromAnalysis(result, originalText));
      return result;
    } catch (requestError) {
      setError(requestError?.message || "Analysis failed. Please try again.");
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, requestText, setBriefState]);

  const updateBriefOverview = useCallback((nextProjectBrief) => {
    setBriefState((previous) => {
      if (!previous?.currentAnalysis) return previous;
      return {
        ...previous,
        currentAnalysis: { ...previous.currentAnalysis, projectBrief: nextProjectBrief },
      };
    });
  }, [setBriefState]);

  const toggleChecklistItem = useCallback((itemId) => {
    setBriefState((previous) => {
      if (!previous?.currentAnalysis) return previous;
      return {
        ...previous,
        currentAnalysis: {
          ...previous.currentAnalysis,
          checklist: previous.currentAnalysis.checklist.map((item) =>
            item.itemId === itemId ? { ...item, checked: !item.checked } : item
          ),
        },
      };
    });
  }, [setBriefState]);

  const applyReplyState = useCallback((nextBriefState) => {
    if (nextBriefState?.currentAnalysis) setBriefState(nextBriefState);
  }, [setBriefState]);

  const restore = useCallback((record) => {
    if (!record) return;
    let nextState = record.briefState;
    if (!nextState?.currentAnalysis && record.analysis) {
      nextState = buildBriefStateFromAnalysis(record.analysis, record.requestText || "");
    }
    nextState = validateBriefState(nextState);
    if (!nextState) {
      setError("This saved brief is damaged or from an older version and cannot be opened.");
      return;
    }
    writeDraft({
      briefState: nextState,
      requestText: record.requestText || nextState.originalRequest?.text || "",
    });
    setError("");
    setIsLoading(false);
  }, []);

  const reset = useCallback(() => {
    writeDraft(EMPTY_DRAFT);
    setError("");
    setIsLoading(false);
  }, []);

  const analysis = briefState?.currentAnalysis ?? null;
  const sourceText = briefState?.originalRequest?.text ?? requestText;

  return {
    data: analysis,
    analysis,
    briefState,
    sourceText,
    requestText,
    isLoading,
    isAnalyzing: isLoading,
    error,
    setRequestText: updateRequestText,
    clearRequest,
    analyze,
    runAnalysis: analyze,
    updateBriefOverview,
    toggleChecklistItem,
    applyReplyState,
    restore,
    loadBriefState: restore,
    reset,
  };
}
