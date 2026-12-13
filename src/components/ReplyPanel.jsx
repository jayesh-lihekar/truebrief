"use client";

import { useEffect, useState } from "react";
import { getFieldLabel } from "../engine/data/domains.js";
import { FIELD_IDS } from "../shared/constants.js";
import {
  analyzeRequest,
  confirmReply,
  submitReply,
} from "../lib/api/client.js";
import { ArrowRightIcon } from "./Icons.jsx";
import QuestionEmail from "./QuestionEmail.jsx";

const SENT_KEY_PREFIX = "truebrief.sent.";

function formatFieldLabel(fieldId, domain) {
  return (
    getFieldLabel(fieldId, domain) ??
    fieldId.replace(/([A-Z])/g, " $1")
  );
}

function buildValidBriefState(briefState, analysis, originalRequest) {
  if (briefState?.currentAnalysis) {
    return briefState;
  }
  return {
    briefId: analysis.briefId,
    version: analysis.version,
    originalRequest,
    replies: [],
    currentAnalysis: analysis,
    changeHistory: [],
  };
}

export default function ReplyPanel({
  briefState: parentBriefState,
  analysis,
  originalRequest,
  selectedQuestionId = "",
  onStateUpdate,
}) {
  const [replyText, setReplyText] = useState("");
  const [questionId, setQuestionId] = useState(selectedQuestionId || "");
  const [copiedNext, setCopiedNext] = useState(false);
  const [prevSelectedQuestionId, setPrevSelectedQuestionId] =
    useState(selectedQuestionId);
  const [fieldSelections, setFieldSelections] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [decidingReplyId, setDecidingReplyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sentIds, setSentIds] = useState([]);

  if (selectedQuestionId !== prevSelectedQuestionId) {
    setPrevSelectedQuestionId(selectedQuestionId);
    if (selectedQuestionId) {
      setQuestionId(selectedQuestionId);
    }
  }

  const briefState = buildValidBriefState(
    parentBriefState,
    analysis,
    originalRequest
  );

  async function ensureServerCompatibleState() {
    if (briefState.currentAnalysis?.items?.length === FIELD_IDS.length) {
      return briefState;
    }
    const freshAnalysis = await analyzeRequest(
      briefState.originalRequest?.text || ""
    );
    const freshOriginal = freshAnalysis.sourceSegments?.find(
      (s) => s.sourceType === "original"
    ) ?? briefState.originalRequest;

    return {
      briefId: freshAnalysis.briefId,
      version: freshAnalysis.version,
      originalRequest: freshOriginal,
      replies: [],
      currentAnalysis: freshAnalysis,
      changeHistory: [],
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!replyText.trim()) {
      setError("Enter the client's reply first.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setNotice("");

    try {
      const workingState = await ensureServerCompatibleState();
      const linkedQuestionId =
        questionId &&
        workingState.currentAnalysis.questions?.some(
          (q) => q.questionId === questionId
        )
          ? questionId
          : null;

      const result = await submitReply({
        briefState: workingState,
        newReply: {
          text: replyText.trim(),
          questionId: linkedQuestionId,
        },
      });

      // The API returns the authoritative pending reply, including its question link.
      const pendingReply = result.reply;

      const nextState = {
        ...workingState,
        version: result.analysis.version,
        replies: [...(workingState.replies || []), pendingReply],
        currentAnalysis: result.analysis,
        changeHistory: [
          ...(workingState.changeHistory || []),
          result.changeList,
        ],
      };

      setFieldSelections((previous) => ({
        ...previous,
        [pendingReply.replyId]: pendingReply.matchedFieldId || "",
      }));

      setReplyText("");
      setQuestionId("");

      setNotice(
        "Reply saved as pending confirmation. Review the field, then accept or reject it."
      );

      onStateUpdate?.(nextState);
    } catch (submitError) {
      setError(submitError?.message || "Could not process this reply.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReplyDecision(reply, confirmed) {
    const selectedFieldId = confirmed
      ? fieldSelections[reply.replyId] || reply.matchedFieldId || ""
      : null;

    if (confirmed && !selectedFieldId) {
      setError("Select a requirement field before accepting.");
      setNotice("");
      return;
    }

    setDecidingReplyId(reply.replyId);
    setError("");
    setNotice("");

    try {
      const result = await confirmReply({
        briefState,
        briefId: briefState.briefId,
        replyId: reply.replyId,
        matchedFieldId: selectedFieldId,
        confirmed,
      });

      const nextState = {
        ...briefState,
        version: result.analysis.version,
        replies: briefState.replies.map((entry) =>
          entry.replyId === result.reply.replyId ? result.reply : entry
        ),
        currentAnalysis: result.analysis,
        changeHistory: [
          ...(briefState.changeHistory || []),
          result.changeList,
        ],
      };

      setNotice(
        confirmed
          ? "Reply accepted. Analysis updated."
          : "Reply rejected. Existing requirements unchanged."
      );

      onStateUpdate?.(nextState);
    } catch (decisionError) {
      setError(decisionError?.message || "Could not update this reply.");
    } finally {
      setDecidingReplyId(null);
    }
  }

  const questions = briefState.currentAnalysis?.questions || [];
  const domain = briefState.currentAnalysis?.domain ?? analysis?.domain;
  // Fields waiting on a pending reply are not asked again.
  const pendingFields = new Set(
    (briefState.replies || [])
      .filter((reply) => reply.status === "pending_confirmation")
      .map((reply) => reply.matchedFieldId)
  );
  const openQuestions = questions.filter(
    (question) => !pendingFields.has(question.fieldId)
  );
  const nextQuestions = openQuestions.slice(0, 3);
  const sentKey = `${SENT_KEY_PREFIX}${briefState.briefId}`;

  useEffect(() => {
    // localStorage is only available in the browser.
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSentIds(JSON.parse(window.localStorage.getItem(sentKey) || "[]"));
    } catch {
      setSentIds([]);
    }
  }, [sentKey]);

  function markSent(ids) {
    const next = [...new Set([...sentIds, ...ids])];
    setSentIds(next);
    try {
      window.localStorage.setItem(sentKey, JSON.stringify(next));
    } catch {
      // Saving is optional.
    }
  }

  async function copyNextQuestions() {
    const text = nextQuestions.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNext(true);
      setTimeout(() => setCopiedNext(false), 1500);
    } catch {
      setCopiedNext(false);
    }
  }
  const replies = briefState.replies || [];
  const changeHistory = briefState.changeHistory || [];
  const changeEvents = changeHistory.flatMap(
    (changeList) => changeList.events || []
  );

  return (
    <div className="space-y-4">
      <QuestionEmail
        analysis={briefState.currentAnalysis}
        questions={openQuestions}
        onMarkSent={markSent}
      />
      <form
        onSubmit={handleSubmit}
        className="rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-[16.5px] font-semibold text-[var(--tb-ink)]">
              Questions
            </h3>
            <p className="mt-0.5 text-[12px] text-[var(--tb-ink-secondary)]">
              Current brief version: v{briefState.version}
            </p>
          </div>
          <span className="rounded-full border border-[var(--tb-confirmed-border)] bg-[var(--tb-confirmed-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--tb-confirmed-ink)]">
            Reply API connected
          </span>
        </div>

        <div className="mt-3 rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-3" data-testid="ask-next">
          {nextQuestions.length === 0 ? (
            <p className="text-[12.5px] font-medium text-[var(--tb-confirmed-ink)]">
              All key questions are answered. The brief is ready to export.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-[var(--tb-ink)]">
                  Ask the client next ({nextQuestions.length} of {questions.length} open)
                </p>
                <button
                  type="button"
                  onClick={copyNextQuestions}
                  className="rounded-[6px] border border-[var(--tb-border)] px-2 py-0.5 text-[11.5px] text-[var(--tb-ink-secondary)] hover:border-[var(--tb-forest)]"
                >
                  {copiedNext ? "Copied" : "Copy questions"}
                </button>
              </div>
              <ol className="mt-2 space-y-1.5">
                {nextQuestions.map((question, index) => (
                  <li key={question.questionId}>
                    <button
                      type="button"
                      onClick={() => setQuestionId(question.questionId)}
                      aria-pressed={questionId === question.questionId}
                      className={`w-full rounded-[8px] border px-2.5 py-1.5 text-left text-[12.5px] ${
                        questionId === question.questionId
                          ? "border-[var(--tb-forest)] bg-[var(--tb-surface-pure)]"
                          : "border-transparent hover:border-[var(--tb-border)]"
                      }`}
                    >
                      <span className="font-medium">{index + 1}. {question.text}</span>
                      <span className="ml-1 text-[11px] text-[var(--tb-ink-muted)]">
                        ({formatFieldLabel(question.fieldId, domain)})
                      </span>
                      {sentIds.includes(question.questionId) ? (
                        <span className="ml-1.5 rounded-full border border-[var(--tb-border)] px-1.5 py-0.5 text-[10.5px] text-[var(--tb-ink-secondary)]">
                          Sent – waiting for answer
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ol>
              <p className="mt-1.5 text-[11px] text-[var(--tb-ink-muted)]">
                Pick a question, paste the client&apos;s answer below. Answered questions drop off after you accept the reply.
              </p>
            </>
          )}
        </div>

        <div className="mt-3">
          <label
            htmlFor="reply-question"
            className="mb-1.5 block text-[12px] font-medium text-[var(--tb-ink-secondary)]"
          >
            Link this reply to a clarification question
          </label>
          <select
            id="reply-question"
            value={questionId}
            onChange={(event) => setQuestionId(event.target.value)}
            className="h-9 w-full rounded-[8px] border border-[var(--tb-border)] bg-[var(--tb-surface)] px-2.5 text-[13px] text-[var(--tb-ink)] focus:border-[var(--tb-forest)] focus:outline-none"
          >
            <option value="">
              No linked question - keep pending confirmation
            </option>
            {questions.map((question) => (
              <option key={question.questionId} value={question.questionId}>
                {formatFieldLabel(question.fieldId, domain)}: {question.text}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3">
          <label
            htmlFor="client-reply"
            className="mb-1.5 block text-[12px] font-medium text-[var(--tb-ink-secondary)]"
          >
            Received client answer
          </label>
          <textarea
            id="client-reply"
            value={replyText}
            onChange={(event) => setReplyText(event.target.value)}
            maxLength={3000}
            rows={3}
            placeholder="Paste the client's reply here..."
            className="w-full resize-none rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-3 text-[13px] leading-[1.5] text-[var(--tb-ink)] placeholder:text-[var(--tb-ink-muted)] focus:border-[var(--tb-forest)] focus:outline-none"
          />
          <p className="mt-1 text-right text-[11px] tabular-nums text-[var(--tb-ink-muted)]">
            {replyText.length}/3000
          </p>
        </div>

        {error ? (
          <p role="alert" className="mt-2 text-[12.5px] text-[var(--tb-missing-ink)]">
            {error}
          </p>
        ) : null}

        {notice ? (
          <p role="status" className="mt-2 text-[12.5px] text-[var(--tb-confirmed-ink)]">
            {notice}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11.5px] text-[var(--tb-ink-muted)]">
            Every reply requires your confirmation before it can update the brief.
          </p>
          <button
            type="submit"
            disabled={
              isSubmitting || decidingReplyId !== null || !replyText.trim()
            }
            className="tb-btn-press group inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] bg-[var(--tb-forest)] px-4 text-[13px] font-medium text-white hover:bg-[var(--tb-forest-hover)] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span>
              {isSubmitting ? "Processing reply..." : "Process client reply"}
            </span>
            <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
      </form>

      {replies.length > 0 ? (
        <div className="tb-result-reveal rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-subtle)] p-4">
          <h4 className="font-serif text-[16px] font-semibold text-[var(--tb-ink)]">
            Reply History
          </h4>
          <div className="mt-2.5 space-y-2.5">
            {replies.map((reply, idx) => (
              <article
                key={reply.replyId}
                style={{ "--stagger-idx": idx }}
                className="tb-stagger-item tb-card-interactive rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--tb-ink-secondary)]">
                    {reply.matchedFieldId
                      ? formatFieldLabel(reply.matchedFieldId, analysis?.domain)
                      : "Unmatched"}
                  </span>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      reply.status === "accepted"
                        ? "border-[var(--tb-confirmed-border)] bg-[var(--tb-confirmed-bg)] text-[var(--tb-confirmed-ink)]"
                        : reply.status === "rejected"
                          ? "border-[var(--tb-missing-border)] bg-[var(--tb-missing-bg)] text-[var(--tb-missing-ink)]"
                          : "border-[var(--tb-unclear-border)] bg-[var(--tb-unclear-bg)] text-[var(--tb-unclear-ink)]"
                    }`}
                  >
                    {reply.status.replace(/_/g, " ")}
                  </span>
                </div>

                <p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-[1.5] text-[var(--tb-ink)]">
                  {reply.text}
                </p>

                {reply.status === "pending_confirmation" ? (
                  <div className="mt-3 space-y-2 border-t border-[var(--tb-border)] pt-3">
                    <label
                      htmlFor={`reply-field-${reply.replyId}`}
                      className="block text-[12px] font-medium text-[var(--tb-ink-secondary)]"
                    >
                      Requirement field (required to accept)
                    </label>

                    <select
                      id={`reply-field-${reply.replyId}`}
                      value={
                        fieldSelections[reply.replyId] ??
                        reply.matchedFieldId ??
                        ""
                      }
                      onChange={(event) =>
                        setFieldSelections((previous) => ({
                          ...previous,
                          [reply.replyId]: event.target.value,
                        }))
                      }
                      disabled={decidingReplyId !== null || Boolean(reply.questionId)}
                      aria-describedby={reply.questionId ? `reply-field-help-${reply.replyId}` : undefined}
                      className="h-9 w-full rounded-[8px] border border-[var(--tb-border)] bg-[var(--tb-surface)] px-2.5 text-[13px] text-[var(--tb-ink)] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      <option value="">Select a requirement field</option>
                      {FIELD_IDS.map((fieldId) => (
                        <option key={fieldId} value={fieldId}>
                          {formatFieldLabel(fieldId, analysis?.domain)}
                        </option>
                      ))}
                    </select>
                    {reply.questionId ? (
                      <p
                        id={`reply-field-help-${reply.replyId}`}
                        className="text-[11.5px] text-[var(--tb-ink-muted)]"
                      >
                        Field locked to the linked clarification question
                      </p>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleReplyDecision(reply, true)}
                        disabled={decidingReplyId !== null}
                        className="tb-btn-press cursor-pointer rounded-[8px] bg-[var(--tb-forest)] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[var(--tb-forest-hover)] disabled:opacity-50"
                      >
                        {decidingReplyId === reply.replyId
                          ? "Saving..."
                          : "Accept reply"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleReplyDecision(reply, false)}
                        disabled={decidingReplyId !== null}
                        className="tb-btn-press cursor-pointer rounded-[8px] border border-[var(--tb-missing-border)] bg-[var(--tb-surface-pure)] px-3 py-1.5 text-[12px] font-medium text-[var(--tb-missing-ink)] hover:bg-[var(--tb-missing-bg)] disabled:opacity-50"
                      >
                        Reject reply
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      ) : null}

      {changeEvents.length > 0 ? (
        <div className="tb-result-reveal rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-subtle)] p-4">
          <h4 className="font-serif text-[16px] font-semibold text-[var(--tb-ink)]">
            Requirement Change History
          </h4>
          <div className="mt-2.5 space-y-2">
            {changeEvents.map((change, idx) => (
              <article
                key={change.changeId}
                style={{ "--stagger-idx": idx }}
                className="tb-stagger-item tb-card-interactive rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[var(--tb-ink)]">
                    {formatFieldLabel(change.fieldId, analysis?.domain)}
                  </span>
                  <span className="rounded-full border border-[var(--tb-border)] bg-[var(--tb-surface-subtle)] px-2 py-0.5 text-[11px] font-medium uppercase text-[var(--tb-ink-secondary)]">
                    {change.changeType.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="mt-1.5 text-[12.5px] text-[var(--tb-ink-secondary)]">
                  {change.summary}
                </p>
              </article>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
