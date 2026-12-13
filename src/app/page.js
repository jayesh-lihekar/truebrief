"use client";

import { useCallback, useEffect, useState } from "react";
import IntroOverlay from "../components/IntroOverlay.jsx";
import OutputTabs from "../components/OutputTabs.jsx";
import RequestInput from "../components/RequestInput.jsx";
import AnalysisOverview from "../components/AnalysisOverview.jsx";
import {
  ClientReplyTrackingView,
  ExamplesView,
  LearnView,
  SavedBriefsView,
} from "../components/SecondaryViews.jsx";
import Sidebar from "../components/Sidebar.jsx";
import TopBar from "../components/TopBar.jsx";
import { useAnalysis } from "../hooks/useAnalysis.js";
import { useSavedBriefs } from "../hooks/useSavedBriefs.js";
import { getHealth } from "../lib/api/client.js";

function applyThemeToDocument(nextTheme) {
  const root = document.documentElement;
  root.dataset.theme = nextTheme;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", nextTheme);
  }
  try {
    const bootSheet = window.__tbBootDarkSheet;
    if (bootSheet && "adoptedStyleSheets" in document) {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
        (sheet) => sheet !== bootSheet
      );
      window.__tbBootDarkSheet = null;
    }
  } catch {
    // Ignore CSSStyleSheet cleanup errors
  }
}

function readStoredTheme() {
  try {
    const primary = window.localStorage.getItem("truebrief-theme");
    if (primary === "dark" || primary === "light") return primary;
    const legacy = window.localStorage.getItem("truebrief.color-scheme");
    if (legacy === "dark" || legacy === "light") return legacy;
  } catch {
    // Ignore restricted storage
  }
  return "light";
}

export default function HomePage() {
  const [activeSection, setActiveSection] = useState("analyze");
  const [savedNotice, setSavedNotice] = useState(false);
  const [activeTab, setActiveTab] = useState("brief");
  const [selectedStatus, setSelectedStatus] = useState(null);
  const [activeEvidenceId, setActiveEvidenceId] = useState(null);
  const [requirementNavigationKey, setRequirementNavigationKey] = useState(0);
  const [evidenceNavigationKey, setEvidenceNavigationKey] = useState(0);

  // Both SSR and initial client render start with identical deterministic values.
  const [theme, setTheme] = useState("light");
  const [introActive, setIntroActive] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [useAI, setUseAI] = useState(true);

  const {
    requestText,
    sourceText,
    briefState,
    analysis,
    isAnalyzing,
    error,
    setRequestText,
    analyze,
    updateBriefOverview,
    toggleChecklistItem,
    applyReplyState,
    restore,
    reset,
  } = useAnalysis();

  const { briefs, storageError, saveBrief, removeBrief } = useSavedBriefs();

  useEffect(() => {
    if (!briefState?.currentAnalysis) return;

    const existingRecord = briefs.find(
      (record) =>
        (record.id || record.briefId) === briefState.briefId
    );
    if (!existingRecord?.briefState) return;

    const currentSnapshot = JSON.stringify(briefState);
    const savedSnapshot = JSON.stringify(existingRecord.briefState);
    if (currentSnapshot === savedSnapshot) return;

    saveBrief({
      requestText: sourceText,
      analysis,
      briefState,
    }, existingRecord.title);
  }, [briefState, briefs, saveBrief, sourceText, analysis]);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      const resolved = readStoredTheme();
      setTheme(resolved);
      applyThemeToDocument(resolved);
    });

    function handleStorage(event) {
      if (
        event.key === "truebrief-theme" ||
        event.key === "truebrief.color-scheme"
      ) {
        const resolved = event.newValue === "dark" ? "dark" : "light";
        setTheme(resolved);
        applyThemeToDocument(resolved);
      }
    }

    window.addEventListener("storage", handleStorage);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getHealth().then((health) => {
      if (!cancelled) setAiAvailable(Boolean(health?.aiConfigured));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleIntroActiveChange = useCallback((active) => {
    setIntroActive(active);
  }, []);

  function handleToggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;
    root.classList.add("tb-theme-animating");
    window.setTimeout(() => {
      root.classList.remove("tb-theme-animating");
    }, 320);

    try {
      window.localStorage.setItem("truebrief-theme", nextTheme);
      window.localStorage.setItem("truebrief.color-scheme", nextTheme);
    } catch {
      // Ignore storage write errors
    }
    setTheme(nextTheme);
    applyThemeToDocument(nextTheme);
  }

  async function handleAnalyze(overrideText, { skipDiscardConfirm = false } = {}) {
    const nextText = typeof overrideText === "string" ? overrideText : requestText;
    if (
      !skipDiscardConfirm &&
      briefState &&
      !confirmDiscardCurrentBrief("Run analysis again and replace the active brief?")
    ) {
      return;
    }
    setSelectedStatus(null);
    setActiveEvidenceId(null);
    const result = await analyze(overrideText, { useAI: aiAvailable && useAI });
    if (result) {
      setActiveTab("brief");
    }
  }

  function handleSaveCurrentBrief() {
    if (!briefState) return;
    const saved = saveBrief({
      requestText: sourceText,
      analysis,
      briefState,
    });
    if (saved) {
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    }
  }

  function confirmDiscardCurrentBrief(actionLabel) {
    if (!requestText.trim() && !briefState) return true;

    const savedRecord = briefState
      ? briefs.find(
          (record) =>
            (record.id || record.briefId) === briefState.briefId
        )
      : null;
    const savedState = savedRecord?.briefState;
    const isSavedAndUnchanged =
      Boolean(savedState) &&
      JSON.stringify(savedState) === JSON.stringify(briefState) &&
      requestText ===
        (savedRecord.requestText || savedState.originalRequest?.text || "");

    if (isSavedAndUnchanged) return true;

    return window.confirm(
      `${actionLabel} The current request, analysis, replies, and unsaved changes will be cleared from the active workspace. Saved briefs will remain available in Briefs. Continue?`
    );
  }

  function handleStartNewBrief() {
    if (isAnalyzing || !confirmDiscardCurrentBrief("Start a new brief?")) {
      return;
    }

    // Preserve the completed active brief before clearing the workspace.
    if (briefState?.currentAnalysis) {
      saveBrief({
        requestText: sourceText,
        analysis,
        briefState,
      });
    }

    reset();
    setActiveSection("analyze");
    setActiveTab("brief");
    setSelectedStatus(null);
    setActiveEvidenceId(null);
    setRequirementNavigationKey((value) => value + 1);
    setEvidenceNavigationKey((value) => value + 1);
    setSavedNotice(false);
  }

  // Clear empties the whole workspace: text, results, unsaved replies,
  // notices. Saved briefs stay in the Briefs list.
  function handleClear() {
    if (isAnalyzing || !confirmDiscardCurrentBrief("Clear this request and its results?")) {
      return;
    }
    reset();
    setActiveTab("brief");
    setSelectedStatus(null);
    setActiveEvidenceId(null);
    setRequirementNavigationKey((value) => value + 1);
    setEvidenceNavigationKey((value) => value + 1);
    setSavedNotice(false);
  }

  async function handleLoadExample(exampleText) {
    if (!confirmDiscardCurrentBrief("Load this example as a new brief?")) {
      return;
    }
    reset();
    setRequestText(exampleText);
    setActiveSection("analyze");
    await handleAnalyze(exampleText, { skipDiscardConfirm: true });
  }

  function handleOpenSavedBrief(savedRecord) {
    if (!confirmDiscardCurrentBrief("Open this saved brief?")) {
      return;
    }
    setSelectedStatus(null);
    setActiveEvidenceId(null);
    restore(savedRecord);
    setActiveTab("brief");
    setActiveSection("analyze");
  }

  function handleStatusSelect(status) {
    setSelectedStatus(status);
    setActiveEvidenceId(null);
    setActiveTab("requirements");
    setRequirementNavigationKey((value) => value + 1);
  }

  function handleEvidenceSelect(evidenceId) {
    if (!evidenceId) return;
    setActiveEvidenceId(evidenceId);
    setEvidenceNavigationKey((value) => value + 1);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--tb-canvas)] text-[var(--tb-ink)]">
      <IntroOverlay onIntroActiveChange={handleIntroActiveChange} />

      <div
        data-tb-shell=""
        data-dashboard-ready={introActive ? "waiting" : "ready"}
        className="flex min-h-screen flex-col"
      >
        <TopBar
          theme={theme}
          onToggleTheme={handleToggleTheme}
          isAnalyzing={isAnalyzing}
          savedNotice={savedNotice}
          briefVersion={briefState?.version ?? 1}
        />

        {storageError ? (
          <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 lg:px-5">
            <p
              role="status"
              className="rounded-[10px] border border-[var(--tb-unclear-border)] bg-[var(--tb-unclear-bg)] px-3.5 py-2 text-[12.5px] text-[var(--tb-unclear-ink)]"
            >
              {storageError}
            </p>
          </div>
        ) : null}

        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 py-4 lg:flex-row lg:items-stretch lg:gap-4 lg:px-5 lg:py-5">
          <Sidebar
            activeSection={activeSection}
            onSelectSection={setActiveSection}
            savedCount={briefs.length}
          />

          {activeSection === "analyze" && (
            <div
              key="view-analyze"
              className="tb-view-enter flex min-w-0 flex-1 flex-col gap-5"
            >
              <RequestInput
                value={requestText}
                onChange={setRequestText}
                onClear={handleClear}
                hasResults={Boolean(analysis)}
                onAnalyze={() => handleAnalyze()}
                onNewBrief={handleStartNewBrief}
                onSaveBrief={handleSaveCurrentBrief}
                savedNotice={savedNotice}
                isComplete={Boolean(analysis)}
                isAnalyzing={isAnalyzing}
                error={error}
                aiAvailable={aiAvailable}
                useAI={useAI}
                onToggleAI={setUseAI}
              />

              <AnalysisOverview
                counts={analysis?.counts}
                analysisId={analysis?.analysisId ?? "initial"}
                selectedStatus={selectedStatus}
                onSelectStatus={handleStatusSelect}
              />

              <OutputTabs
                briefState={briefState}
                analysis={analysis}
                sourceText={sourceText}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                selectedStatus={selectedStatus}
                onSelectStatus={handleStatusSelect}
                onClearStatusFilter={() => setSelectedStatus(null)}
                requirementNavigationKey={requirementNavigationKey}
                activeEvidenceId={activeEvidenceId}
                evidenceNavigationKey={evidenceNavigationKey}
                onEvidenceSelect={handleEvidenceSelect}
                isAnalyzing={isAnalyzing}
                error={error}
                onUpdateBriefOverview={updateBriefOverview}
                onToggleChecklistItem={toggleChecklistItem}
                onSendBrief={() => setActiveSection("client-replies")}
                onApplyReplyState={applyReplyState}
                onSaveBrief={handleSaveCurrentBrief}
                savedNotice={savedNotice}
              />
            </div>
          )}

          {activeSection === "briefs" && (
            <div key="view-briefs" className="tb-view-enter flex min-w-0 flex-1">
              <SavedBriefsView
                savedBriefs={briefs}
                currentBriefState={briefState}
                onSaveCurrent={handleSaveCurrentBrief}
                onOpenBrief={handleOpenSavedBrief}
                onDeleteBrief={removeBrief}
                onGoAnalyze={() => setActiveSection("analyze")}
              />
            </div>
          )}

          {activeSection === "examples" && (
            <div key="view-examples" className="tb-view-enter flex min-w-0 flex-1">
              <ExamplesView onSelectExample={handleLoadExample} />
            </div>
          )}

          {activeSection === "learn" && (
            <div key="view-learn" className="tb-view-enter flex min-w-0 flex-1">
              <LearnView onGoAnalyze={() => setActiveSection("analyze")} />
            </div>
          )}
          {activeSection === "client-replies" && (
            <div
              key="view-client-replies"
              className="tb-view-enter flex min-w-0 flex-1"
            >
              <ClientReplyTrackingView
                briefState={briefState}
                analysis={analysis}
                originalRequest={analysis?.sourceSegments?.find(
                  (source) => source.sourceType === "original"
                )}
                onApplyReplyState={applyReplyState}
                onGoAnalyze={() => setActiveSection("analyze")}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
