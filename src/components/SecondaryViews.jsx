"use client";

import { useState } from "react";

import { EXAMPLE_REQUESTS } from "../lib/sampleData.js";
import ReplyPanel from "./ReplyPanel.jsx";
import {
  ArrowRightIcon,
  ArrowsExchangeIcon,
  BookmarkIcon,
  CheckCircleOutlineIcon,
  HelpCircleIcon,
  MinusCircleOutlineIcon,
  TrashIcon,
} from "./Icons.jsx";

export function SavedBriefsView({
  savedBriefs = [],
  currentBriefState,
  onSaveCurrent,
  onOpenBrief,
  onDeleteBrief,
  onGoAnalyze,
}) {
  return (
    <section className="flex-1 rounded-[16px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-6 shadow-[var(--tb-shadow-card)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[23px] font-semibold text-[var(--tb-ink)]">
            Saved Briefs
          </h1>
          <p className="mt-1 text-[13px] text-[var(--tb-ink-secondary)]">
            Stored locally in your browser. Your original client text and version history stay private to this device.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSaveCurrent?.(currentBriefState)}
          className="tb-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] bg-[var(--tb-forest)] px-4 text-[13px] font-medium text-white hover:bg-[var(--tb-forest-hover)]"
        >
          <BookmarkIcon className="h-4 w-4" />
          <span>Save Active Brief</span>
        </button>
      </div>

      {savedBriefs.length === 0 ? (
        <div className="tb-result-reveal mt-6 rounded-[12px] border border-dashed border-[var(--tb-border-strong)] bg-[var(--tb-surface-pure)] p-8 text-center">
          <p className="font-serif text-[17px] font-semibold text-[var(--tb-ink)]">
            No saved briefs yet
          </p>
          <p className="mt-1 text-[13px] text-[var(--tb-ink-secondary)]">
            Analyze a client request or click &ldquo;Save Active Brief&rdquo; to store a snapshot here.
          </p>
          <button
            type="button"
            onClick={onGoAnalyze}
            className="tb-btn-press group mt-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border border-[var(--tb-border-strong)] bg-[var(--tb-surface)] px-4 text-[13px] font-medium text-[var(--tb-ink)] hover:bg-[var(--tb-surface-muted)]"
          >
            <span>Return to Analyze</span>
            <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
      ) : (
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {savedBriefs.map((record, index) => {
            const recordId = record.id || record.briefId;
            const recordAnalysis =
              record.briefState?.currentAnalysis || record.analysis;
            const counts = recordAnalysis?.counts ?? {};
            const version =
              record.version ??
              record.briefState?.version ??
              recordAnalysis?.version ??
              1;
            return (
              <div
                key={recordId}
                style={{ "--stagger-idx": index }}
                className="tb-stagger-item tb-card-interactive flex flex-col justify-between rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-serif text-[16.5px] font-semibold text-[var(--tb-ink)]">
                      {record.title}
                    </h2>
                    <span className="rounded-full bg-[var(--tb-surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--tb-ink-secondary)]">
                      v{version}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[12.5px] text-[var(--tb-ink-secondary)]">
                    {recordAnalysis?.projectBrief}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--tb-border)] pt-3">
                  <div className="flex items-center gap-2 text-[11.5px] font-medium">
                    <span className="text-[var(--tb-confirmed-ink)]">
                      {counts.confirmed ?? 0} Confirmed
                    </span>
                    <span className="text-[var(--tb-unclear-ink)]">
                      {counts.unclear ?? 0} Unclear
                    </span>
                    <span className="text-[var(--tb-missing-ink)]">
                      {counts.missing ?? 0} Missing
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDeleteBrief?.(recordId)}
                      aria-label={`Delete ${record.title}`}
                      className="tb-btn-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-[7px] border border-[var(--tb-border)] text-[var(--tb-ink-secondary)] hover:bg-[var(--tb-missing-bg)] hover:text-[var(--tb-missing-ink)]"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenBrief?.(record)}
                      className="tb-btn-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-[7px] bg-[var(--tb-forest)] px-3 text-[12.5px] font-medium text-white hover:bg-[var(--tb-forest-hover)]"
                    >
                      <span>Open</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function ExamplesView({ onSelectExample }) {
  return (
    <section className="flex-1 rounded-[16px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-6 shadow-[var(--tb-shadow-card)]">
      <h1 className="font-serif text-[23px] font-semibold text-[var(--tb-ink)]">
        Example Client Requests
      </h1>
      <p className="mt-1 text-[13px] text-[var(--tb-ink-secondary)]">
        Load a realistic client inquiry into the analyzer to test how TrueBrief detects vague terms, missing decisions, and conflicting constraints.
      </p>

      <div className="mt-5 grid gap-3.5 md:grid-cols-2">
        {EXAMPLE_REQUESTS.map((example, index) => (
          <article
            key={example.id}
            style={{ "--stagger-idx": index }}
            className="tb-stagger-item tb-card-interactive flex flex-col justify-between rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] p-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-[16.5px] font-semibold text-[var(--tb-ink)]">
                  {example.title}
                </h2>
                <span className="rounded-full border border-[var(--tb-forest-soft-border)] bg-[var(--tb-forest-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--tb-forest)]">
                  {example.tag}
                </span>
              </div>
              <p className="mt-1.5 text-[12.5px] text-[var(--tb-ink-secondary)]">
                {example.description}
              </p>
              <blockquote className="mt-3 rounded-[8px] border border-[var(--tb-border)] bg-[var(--tb-surface-subtle)] p-3 text-[12.5px] leading-[1.5] text-[var(--tb-ink)]">
                {example.text}
              </blockquote>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => onSelectExample?.(example.text)}
                className="tb-btn-press group inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] bg-[var(--tb-forest)] px-3.5 text-[13px] font-medium text-white hover:bg-[var(--tb-forest-hover)]"
              >
                <span>Load &amp; Analyze</span>
                <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function LearnView({ onGoAnalyze }) {
  const classifications = [
    {
      title: "Confirmed",
      desc: "Concrete requirement supported by at least one exact, verified quote from the client.",
      Icon: CheckCircleOutlineIcon,
      cardClass:
        "bg-[var(--tb-confirmed-bg)] border-[var(--tb-confirmed-border)]",
      inkClass: "text-[var(--tb-confirmed-ink)]",
    },
    {
      title: "Unclear",
      desc: "Client mentioned the topic using vague or hedged words like 'modern', 'quickly', or 'reasonable'.",
      Icon: HelpCircleIcon,
      cardClass:
        "bg-[var(--tb-unclear-bg)] border-[var(--tb-unclear-border)]",
      inkClass: "text-[var(--tb-unclear-ink)]",
    },
    {
      title: "Missing",
      desc: "No supported information exists yet. TrueBrief never invents unstated assumptions.",
      Icon: MinusCircleOutlineIcon,
      cardClass:
        "bg-[var(--tb-missing-bg)] border-[var(--tb-missing-border)]",
      inkClass: "text-[var(--tb-missing-ink)]",
    },
    {
      title: "Conflicting",
      desc: "At least two distinct numeric, date, or monetary values were found and must be resolved explicitly.",
      Icon: ArrowsExchangeIcon,
      cardClass:
        "bg-[var(--tb-conflicting-bg)] border-[var(--tb-conflicting-border)]",
      inkClass: "text-[var(--tb-conflicting-ink)]",
    },
  ];

  return (
    <section className="flex-1 rounded-[16px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-6 shadow-[var(--tb-shadow-card)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[23px] font-semibold text-[var(--tb-ink)]">
            How TrueBrief Works
          </h1>
          <p className="mt-1 text-[13px] text-[var(--tb-ink-secondary)]">
            Evidence-first requirement classification keeps agreed scope clear and surfaces ambiguity before work begins.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoAnalyze}
          className="tb-btn-press group inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] bg-[var(--tb-forest)] px-4 text-[13px] font-medium text-white hover:bg-[var(--tb-forest-hover)]"
        >
          <span>Back to Analyzer</span>
          <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {classifications.map(({ title, desc, Icon, cardClass, inkClass }, index) => (
          <div
            key={title}
            style={{ "--stagger-idx": index }}
            className={`tb-stagger-item tb-card-interactive rounded-[12px] border p-4 ${cardClass}`}
          >
            <div className={`flex items-center gap-2 ${inkClass}`}>
              <Icon className="h-4 w-4 shrink-0" />
              <h2 className="font-serif text-[16px] font-semibold">{title}</h2>
            </div>
            <p className="mt-1.5 text-[13px] leading-[1.5] text-[var(--tb-ink)]">
              {desc}
            </p>
          </div>
        ))}
      </div>

      <div className="tb-result-reveal mt-5 rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] p-4">
        <h2 className="font-serif text-[16.5px] font-semibold text-[var(--tb-ink)]">
          Three-Step Workflow
        </h2>
        <ol className="mt-2.5 space-y-2 text-[13px] leading-[1.5] text-[var(--tb-ink-secondary)]">
          <li>
            <strong className="text-[var(--tb-ink)]">1. Analyze Request:</strong>{" "}
            Paste raw client emails or notes. TrueBrief verifies every extracted detail against exact character positions in the original text.
          </li>
          <li>
            <strong className="text-[var(--tb-ink)]">2. Review &amp; Question:</strong>{" "}
            Inspect Deliverables and prioritized Clarification Questions to spot high-risk gaps like missing budgets or conflicting deadlines.
          </li>
          <li>
            <strong className="text-[var(--tb-ink)]">3. Apply Client Replies:</strong>{" "}
            Record follow-up replies separately under Questions, confirm which requirement they answer, and track versioned changes cleanly.
          </li>
        </ol>
      </div>
    </section>
  );
}


export function ClientReplyTrackingView({
  briefState,
  analysis,
  originalRequest,
  onApplyReplyState,
  onGoAnalyze,
}) {
  const [selectedQuestionId, setSelectedQuestionId] = useState("");
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  const questions = analysis?.questions || [];

  async function handleCopyQuestions() {
    if (!questions.length) return;

    const text = questions
      .map((question, index) => `${index + 1}. ${question.text}`)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedQuestions(true);
      window.setTimeout(() => setCopiedQuestions(false), 1800);
    } catch {
      setCopiedQuestions(false);
    }
  }

  return (
    <section className="flex-1 min-w-0 rounded-[16px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-5 shadow-[var(--tb-shadow-card)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[23px] font-semibold text-[var(--tb-ink)]">
            Client Reply Tracking
          </h1>
          <p className="mt-1 text-[13px] text-[var(--tb-ink-secondary)]">
            Manage clarification questions, record client replies, and track confirmed requirement changes.
          </p>
        </div>

        {!analysis && (
          <button
            type="button"
            onClick={onGoAnalyze}
            className="tb-btn-press rounded-[8px] bg-[var(--tb-forest)] px-4 py-2 text-[13px] font-medium text-white"
          >
            Go to Analyze
          </button>
        )}
      </div>

      {!analysis ? (
        <div className="mt-6 rounded-[12px] border border-dashed border-[var(--tb-border-strong)] bg-[var(--tb-surface-pure)] p-8 text-center">
          <h2 className="font-serif text-[17px] font-semibold text-[var(--tb-ink)]">
            No active brief yet
          </h2>
          <p className="mt-2 text-[13px] text-[var(--tb-ink-secondary)]">
            Analyze a client request first. Its clarification questions will appear here.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6 rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-[18px] font-semibold text-[var(--tb-ink)]">
                  Clarification Questions
                </h2>
                <p className="mt-1 text-[12px] text-[var(--tb-ink-secondary)]">
                  {questions.length} questions from the active analysis
                </p>
              </div>

              <button
                type="button"
                disabled={!questions.length}
                onClick={handleCopyQuestions}
                className="tb-btn-press rounded-[8px] border border-[var(--tb-border)] px-3 py-2 text-[12px] font-medium text-[var(--tb-ink)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {copiedQuestions ? "Copied!" : "Copy Questions"}
              </button>
            </div>

            {questions.length === 0 ? (
              <p className="mt-4 text-[13px] text-[var(--tb-ink-secondary)]">
                No clarification questions were generated for this brief.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {questions.map((question, index) => {
                  const priority = (question.priority || "medium").toLowerCase();
                  const priorityClass =
                    priority === "high"
                      ? "bg-[var(--tb-missing-bg)] text-[var(--tb-missing-ink)] border-[var(--tb-missing-border)]"
                      : priority === "low"
                        ? "bg-[var(--tb-surface-muted)] text-[var(--tb-ink-secondary)] border-[var(--tb-border)]"
                        : "bg-[var(--tb-unclear-bg)] text-[var(--tb-unclear-ink)] border-[var(--tb-unclear-border)]";

                  return (
                    <button
                      key={question.id || question.questionId || index}
                      type="button"
                      onClick={() =>
                        setSelectedQuestionId(
                          question.id || question.questionId || ""
                        )
                      }
                      className={`w-full rounded-[10px] border p-3 text-left transition-colors ${
                        selectedQuestionId === (question.id || question.questionId)
                          ? "border-[var(--tb-forest)] bg-[var(--tb-surface-muted)]"
                          : "border-[var(--tb-border)] bg-[var(--tb-surface)] hover:bg-[var(--tb-surface-muted)]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--tb-ink-secondary)]">
                          Question {index + 1}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${priorityClass}`}>
                          {priority} priority
                        </span>
                      </div>
                      <p className="mt-2 text-[13px] leading-6 text-[var(--tb-ink)]">
                        {question.text}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5">
            <ReplyPanel
              briefState={briefState}
              analysis={analysis}
              originalRequest={originalRequest}
              selectedQuestionId={selectedQuestionId}
              onStateUpdate={onApplyReplyState}
            />
          </div>
        </>
      )}
    </section>
  );
}
