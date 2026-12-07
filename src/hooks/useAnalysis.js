"use client";

import { useCallback, useEffect, useState } from "react";
import { analyzeRequest } from "../lib/api/client.js";
import { MAX_INPUT_CHARS } from "../shared/constants.js";

function waitMinimum(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  const [requestText, setRequestText] = useState("");
  const [briefState, setBriefState] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [persistenceReady, setPersistenceReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("truebrief.activeBrief.v1");
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.briefState?.currentAnalysis) {
          setBriefState(saved.briefState);
        }
        if (typeof saved?.requestText === "string") {
          setRequestText(saved.requestText.slice(0, MAX_INPUT_CHARS));
        }
      }
    } catch {
      // Keep the workspace usable when browser storage is unavailable.
    } finally {
      setPersistenceReady(true);
    }
  }, []);

  useEffect(() => {
    if (!persistenceReady) return;
    try {
      if (briefState?.currentAnalysis || requestText) {
        window.localStorage.setItem(
          "truebrief.activeBrief.v1",
          JSON.stringify({
            briefState: briefState?.currentAnalysis ? briefState : null,
            requestText:
              requestText || briefState?.originalRequest?.text || "",
            savedAt: new Date().toISOString(),
          })
        );
      } else {
        window.localStorage.removeItem("truebrief.activeBrief.v1");
      }
    } catch {
      // Storage is best-effort; analysis and reply workflows remain available.
    }
  }, [briefState, requestText, persistenceReady]);

  const updateRequestText = useCallback((nextText) => {
    setRequestText(String(nextText ?? "").slice(0, MAX_INPUT_CHARS));
    setError("");
  }, []);

  const clearRequest = useCallback(() => {
    setRequestText("");
    setError("");
  }, []);

  const analyze = useCallback(
    async (overrideText, options = {}) => {
      const originalText =
        typeof overrideText === "string" ? overrideText : requestText;
      if (!originalText.trim()) {
        setError("Enter the client's request before analyzing.");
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
        const nextBriefState = buildBriefStateFromAnalysis(result, originalText);
        setBriefState(nextBriefState);
        return result;
      } catch (requestError) {
        setError(
          requestError?.message || "Analysis failed. Please try again."
        );
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [requestText]
  );

  const updateBriefOverview = useCallback((nextProjectBrief) => {
    setBriefState((prev) => {
      if (!prev?.currentAnalysis) return prev;
      return {
        ...prev,
        currentAnalysis: {
          ...prev.currentAnalysis,
          projectBrief: nextProjectBrief,
        },
      };
    });
  }, []);

  const toggleChecklistItem = useCallback((itemId) => {
    setBriefState((prev) => {
      if (!prev?.currentAnalysis) return prev;
      const nextChecklist = prev.currentAnalysis.checklist.map((item) =>
        item.itemId === itemId ? { ...item, checked: !item.checked } : item
      );
      return {
        ...prev,
        currentAnalysis: {
          ...prev.currentAnalysis,
          checklist: nextChecklist,
        },
      };
    });
  }, []);

  const applyReplyState = useCallback((nextBriefState) => {
    if (!nextBriefState?.currentAnalysis) return;
    setBriefState(nextBriefState);
  }, []);

  const restore = useCallback((savedRecord) => {
    if (!savedRecord) return;
    if (savedRecord.briefState?.currentAnalysis) {
      setBriefState(savedRecord.briefState);
      setRequestText(
        savedRecord.requestText ||
          savedRecord.briefState.originalRequest?.text ||
          ""
      );
      setError("");
      setIsLoading(false);
      return;
    }

    if (savedRecord.analysis) {
      const nextState = buildBriefStateFromAnalysis(
        savedRecord.analysis,
        savedRecord.requestText || ""
      );
      setBriefState(nextState);
      setRequestText(
        savedRecord.requestText || nextState.originalRequest?.text || ""
      );
      setError("");
      setIsLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setBriefState(null);
    setRequestText("");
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
