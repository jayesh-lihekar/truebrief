"use client";

import { useCallback, useState } from "react";
import { analyzeRequest } from "../lib/api/client.js";

export function useAnalysis() {
  const [data, setData] = useState(null);
  const [sourceText, setSourceText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const analyze = useCallback(async (requestText) => {
    const originalText = typeof requestText === "string" ? requestText : "";
    if (!originalText.trim()) {
      setError("Enter the client's request before analyzing.");
      setData(null);
      return null;
    }

    setIsLoading(true);
    setError("");
    setData(null);
    setSourceText(originalText);

    try {
      const result = await analyzeRequest(originalText);
      setData(result);
      return result;
    } catch (requestError) {
      setError(requestError?.message || "Analysis failed. Please try again.");
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const restore = useCallback((brief) => {
    setSourceText(brief?.requestText || "");
    setData(brief?.analysis || null);
    setError("");
    setIsLoading(false);
  }, []);

  const reset = useCallback(() => {
    setData(null);
    setSourceText("");
    setError("");
    setIsLoading(false);
  }, []);

  return { data, sourceText, isLoading, error, analyze, restore, reset };
}