"use client";

import { useState } from "react";
import RequestInput from "../components/RequestInput.jsx";
import ResultsSummary from "../components/ResultsSummary.jsx";
import RequirementList from "../components/RequirementList.jsx";
import OriginalText from "../components/OriginalText.jsx";
import OutputTabs from "../components/OutputTabs.jsx";
import ReplyPanel from "../components/ReplyPanel.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import { useAnalysis } from "../hooks/useAnalysis.js";
import { useSavedBriefs } from "../hooks/useSavedBriefs.js";

function ChecklistOutput({ checklist = [] }) {
  if (!checklist.length) {
    return <div className="empty-state">No checklist items were generated.</div>;
  }

  const groups = [
    { id: "deliverable", title: "Deliverables" },
    { id: "resolve_before_start", title: "Resolve before work begins" },
  ];

  return (
    <div className="space-y-6">
      {groups.map((group) => {
        const entries = checklist.filter((item) => item.group === group.id);
        if (!entries.length) return null;

        return (
          <section key={group.id}>
            <h3 className="mb-3 font-semibold text-slate-900">{group.title}</h3>
            <ul className="space-y-2">
              {entries.map((item) => (
                <li key={item.itemId} className="panel flex gap-3 p-4">
                  <span aria-hidden="true" className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-slate-400" />
                  <div>
                    <p className="text-sm leading-6 text-slate-800">{item.text}</p>
                    {item.fieldId ? (
                      <p className="mt-1 text-xs text-slate-400">{item.fieldId}</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function QuestionsOutput({ questions = [] }) {
  if (!questions.length) {
    return <div className="empty-state">No clarification questions are required.</div>;
  }

  return (
    <div className="space-y-3">
      {questions.map((question, index) => (
        <article key={question.questionId} className="panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">{index + 1}. {question.text}</p>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-700">
              {question.priority} priority
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {question.fieldId} {"\u00B7"} {question.unresolvedStatus}
          </p>
          {question.evidence?.length ? (
            <div className="mt-3 space-y-2">
              {question.evidence.map((entry) => (
                <blockquote key={entry.evidenceId} className="border-l-2 border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  {entry.quote}
                </blockquote>
              ))}
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}

export default function Home() {
  const [requestText, setRequestText] = useState("");
  const [activeTab, setActiveTab] = useState("Brief");
  const [replySession, setReplySession] = useState(0);
  const [selectedStatus, setSelectedStatus] = useState(null);
  const [activeEvidenceId, setActiveEvidenceId] = useState(null);
  const [requirementNavigationKey, setRequirementNavigationKey] = useState(0);
  const [evidenceNavigationKey, setEvidenceNavigationKey] = useState(0);

  const {
    data,
    sourceText,
    isLoading,
    error,
    analyze,
    restore,
    reset,
  } = useAnalysis();

  const {
    briefs,
    isLoaded,
    storageError,
    saveBrief,
    removeBrief,
  } = useSavedBriefs();

  const items = Array.isArray(data?.items) ? data.items : [];
  const originalSource = Array.isArray(data?.sourceSegments)
    ? data.sourceSegments.find((source) => source.sourceType === "original")
    : null;

  async function handleAnalyze() {
    setSelectedStatus(null);
    setActiveEvidenceId(null);
    const result = await analyze(requestText);
    if (result) {
      setActiveTab("Brief");
      setReplySession((value) => value + 1);
    }
  }

  function handleSave() {
    const saved = saveBrief({ requestText: sourceText, analysis: data });
    if (saved) window.alert("Brief saved in this browser.");
  }

  function handleRestore(brief) {
    setSelectedStatus(null);
    setActiveEvidenceId(null);
    const restoredText = brief.requestText || brief.analysis?.sourceSegments?.find(
      (source) => source.sourceType === "original"
    )?.text || "";
    setRequestText(restoredText);
    restore({ ...brief, requestText: restoredText });
    setActiveTab("Brief");
    setReplySession((value) => value + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleNewAnalysis() {
    setSelectedStatus(null);
    setActiveEvidenceId(null);
    setRequestText("");
    reset();
    setActiveTab("Brief");
    setReplySession((value) => value + 1);
  }

  function handleStatusSelect(status) {
    setSelectedStatus(status);
    setActiveEvidenceId(null);
    setActiveTab("Requirements");
    setRequirementNavigationKey((value) => value + 1);
  }

  function handleEvidenceSelect(evidenceId) {
    if (!evidenceId) return;
    setActiveEvidenceId(evidenceId);
    setEvidenceNavigationKey((value) => value + 1);
  }

  function handleReplyAnalysisUpdate(nextAnalysis) {
    restore({ requestText: sourceText, analysis: nextAnalysis });
  }

  return (
    <main className="min-h-screen bg-[#f7f8fa] text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-950 text-sm font-bold text-white">TB</div>
            <div>
              <p className="font-semibold tracking-tight">TrueBrief</p>
              <p className="text-xs text-slate-500">Client request intelligence</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-500">MVP | Rules engine</span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <section className="mb-8 max-w-3xl">
          <p className="eyebrow">TURN MESSAGES INTO CLARITY</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Understand the request before the work begins.</h1>
          <p className="mt-3 text-base leading-7 text-slate-500">Paste a client's message to generate a structured brief, verify requirements, and identify what still needs clarification.</p>
        </section>

        <RequestInput
          value={requestText}
          onChange={setRequestText}
          onSubmit={handleAnalyze}
          isLoading={isLoading}
          error={error}
        />

        {isLoaded && briefs.length > 0 ? (
          <section className="mt-6 panel p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-semibold">Saved briefs</h2>
              <span className="text-xs text-slate-400">Stored locally in this browser</span>
            </div>
            <div className="space-y-2">
              {briefs.map((brief) => (
                <div key={brief.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
                  <button type="button" onClick={() => handleRestore(brief)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm font-medium text-slate-800">{brief.title}</span>
                    <span className="text-xs text-slate-400">{brief.savedAt ? new Date(brief.savedAt).toLocaleString() : "Saved brief"}</span>
                  </button>
                  <button type="button" onClick={() => removeBrief(brief.id)} className="px-2 py-1 text-xs text-slate-500 hover:text-red-700">Delete</button>
                </div>
              ))}
            </div>
          </section>
        ) : null}
        {storageError ? <p role="status" className="mt-3 text-sm text-amber-700">{storageError}</p> : null}

        {data ? (
          <section className="mt-8 space-y-6" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">ANALYSIS RESULTS</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight">Request breakdown</h2>
                <p className="mt-1 text-xs text-slate-400">Version {data.version} {"\u00B7"} {data.processingMode.replace(/_/g, " ")}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={handleSave} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-50">Save brief</button>
                <button type="button" onClick={handleNewAnalysis} className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700">New analysis</button>
              </div>
            </div>

            <ResultsSummary data={data} sourceText={sourceText} onSelectStatus={handleStatusSelect} selectedStatus={selectedStatus} />

            <section className="panel p-4 sm:p-6">
              <OutputTabs activeTab={activeTab} onChange={setActiveTab} />
              <div className="pt-5">
                {activeTab === "Requirements" ? (
                  <RequirementList items={items} selectedStatus={selectedStatus} navigationKey={requirementNavigationKey} onClearFilter={() => setSelectedStatus(null)} onEvidenceSelect={handleEvidenceSelect} />
                ) : activeTab === "Brief" ? (
                  <div className="rounded-xl bg-slate-50 p-4 sm:p-5">
                    <h3 className="mb-3 font-semibold text-slate-900">Generated project brief</h3>
                    <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-700">{data.projectBrief}</pre>
                  </div>
                ) : activeTab === "Deliverables" ? (
                  <ChecklistOutput checklist={data.checklist || []} />
                ) : (
                  <QuestionsOutput questions={data.questions || []} />
                )}
              </div>
            </section>

            <OriginalText
              text={originalSource?.text || sourceText}
              sourceId={originalSource?.sourceId}
              items={items}
              activeEvidenceId={activeEvidenceId}
              navigationKey={evidenceNavigationKey}
            />

            <ReplyPanel
              key={replySession}
              analysis={data}
              originalRequest={originalSource}
              onAnalysisUpdate={handleReplyAnalysisUpdate}
            />
          </section>
        ) : null}

        <footer className="mt-12 border-t border-slate-200 pt-5 text-xs leading-6 text-slate-400">
          TrueBrief MVP. Review extracted requirements and source evidence before relying on the generated brief.
        </footer>
      </div>
    </main>
  );
}