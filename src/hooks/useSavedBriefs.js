"use client";

import { useCallback, useEffect, useState } from "react";
import {
  deleteSavedBrief,
  getSavedBriefs,
  saveSavedBrief,
} from "../lib/storage/briefsRepo.js";

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `brief-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function useSavedBriefs() {
  const [briefs, setBriefs] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    try {
      setBriefs(getSavedBriefs());
    } catch {
      setStorageError("Saved briefs could not be loaded from this browser.");
    } finally {
      setIsLoaded(true);
    }
  }, []);

  const saveBrief = useCallback((input) => {
    try {
      const brief = {
        id: createId(),
        title: (input?.requestText || "Untitled request").slice(0, 64),
        requestText: input?.requestText || "",
        analysis: input?.analysis || null,
        savedAt: new Date().toISOString(),
      };
      setBriefs(saveSavedBrief(brief));
      setStorageError("");
      return brief;
    } catch {
      setStorageError("This browser could not save the brief. Check local storage settings.");
      return null;
    }
  }, []);

  const removeBrief = useCallback((id) => {
    try {
      setBriefs(deleteSavedBrief(id));
      setStorageError("");
    } catch {
      setStorageError("The saved brief could not be deleted.");
    }
  }, []);

  return { briefs, isLoaded, storageError, saveBrief, removeBrief };
}