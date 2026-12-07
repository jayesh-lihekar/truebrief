"use client";

import { useState } from "react";
import { FIELD_IDS } from "../shared/constants.js";
import {
  submitReply,
  confirmReply,
} from "../lib/api/client.js";

function createInitialBriefState(analysis, originalRequest) {
  return {
    briefId: analysis.briefId,
    version: analysis.version,
    originalRequest,
    replies: [],
    currentAnalysis: analysis,
    changeHistory: [],
  };
}

function formatFieldLabel(fieldId) {
  return fieldId.replace(/([A-Z])/g, " $1");
}

export default function ReplyPanel({
  analysis,
  originalRequest,
  onAnalysisUpdate,
}) {
  const [briefState, setBriefState] = useState(() =>
    createInitialBriefState(analysis, originalRequest)
  );

  const [replyText, setReplyText] = useState("");
  const [questionId, setQuestionId] = useState("");
  const [fieldSelections, setFieldSelections] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [decidingReplyId, setDecidingReplyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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
      const result = await submitReply({
        briefState,
        newReply: {
          text: replyText.trim(),
          questionId: questionId || null,
        },
      });

      const nextState = {
        ...briefState,
        version: result.analysis.version,
        replies: [...briefState.replies, result.reply],
        currentAnalysis: result.analysis,
        changeHistory: [
          ...briefState.changeHistory,
          result.changeList,
        ],
      };

      setBriefState(nextState);

      setFieldSelections((previous) => ({
        ...previous,
        [result.reply.replyId]:
          result.reply.matchedFieldId || "",
      }));

      setReplyText("");
      setQuestionId("");

      setNotice(
        result.reply.status === "accepted"
          ? "Reply processed and analysis updated."
          : "Reply saved as pending confirmation."
      );

      onAnalysisUpdate?.(result.analysis);
    } catch (submitError) {
      setError(
        submitError?.message || "Could not process this reply."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReplyDecision(reply, confirmed) {
    const selectedFieldId = confirmed
      ? fieldSelections[reply.replyId] ||
        reply.matchedFieldId ||
        ""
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
          entry.replyId === result.reply.replyId
            ? result.reply
            : entry
        ),
        currentAnalysis: result.analysis,
        changeHistory: [
          ...briefState.changeHistory,
          result.changeList,
        ],
      };

      setBriefState(nextState);

      setNotice(
        confirmed
          ? "Reply accepted. Analysis updated."
          : "Reply rejected. Existing requirements unchanged."
      );

      onAnalysisUpdate?.(result.analysis);
    } catch (decisionError) {
      setError(
        decisionError?.message || "Could not update this reply."
      );
    } finally {
      setDecidingReplyId(null);
    }
  }

  const questions = briefState.currentAnalysis.questions || [];

  const changeEvents = briefState.changeHistory.flatMap(
    (changeList) => changeList.events || []
  );

  return (
    <section className="panel p-5 sm:p-6">

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-900">
            Client reply tracking
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Current brief version: {briefState.version}
          </p>
        </div>

        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
          Reply API connected
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3">

        <div>
          <label
            htmlFor="reply-question"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Link this reply to a clarification question
          </label>

          <select
            id="reply-question"
            value={questionId}
            onChange={(event) => setQuestionId(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800"
          >
            <option value="">
              No linked question - keep pending confirmation
            </option>

            {questions.map((question) => (
              <option
                key={question.questionId}
                value={question.questionId}
              >
                {question.fieldId}: {question.text}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="client-reply"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Client reply
          </label>

          <textarea
            id="client-reply"
            value={replyText}
            onChange={(event) => setReplyText(event.target.value)}
            maxLength={3000}
            rows={4}
            placeholder="Paste the client's reply here..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm leading-6 text-slate-800 outline-none focus:border-slate-400"
          />

          <p className="mt-1 text-right text-xs text-slate-400">
            {replyText.length}/3000
          </p>
        </div>

        {error ? (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        ) : null}

        {notice ? (
          <p role="status" className="text-sm text-emerald-700">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={
            isSubmitting ||
            decidingReplyId !== null ||
            !replyText.trim()
          }
          className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? "Processing reply..." : "Process client reply"}
        </button>

        <p className="text-xs leading-5 text-slate-400">
          Linked replies are processed automatically.
          Unlinked replies remain pending until reviewed.
        </p>
      </form>

      {briefState.replies.length > 0 ? (
        <div className="mt-6 border-t border-slate-200 pt-5">

          <h4 className="mb-3 text-sm font-semibold text-slate-900">
            Reply history
          </h4>

          <div className="space-y-3">

            {briefState.replies.map((reply) => (
              <article
                key={reply.replyId}
                className="rounded-xl bg-slate-50 p-3"
              >

                <div className="flex flex-wrap items-center justify-between gap-2">

                  <span className="text-xs font-medium text-slate-500">
                    {reply.matchedFieldId || "Unmatched"}
                  </span>

                  <span className={`rounded-full px-2 py-1 text-xs ${
                    reply.status === "accepted"
                      ? "bg-emerald-50 text-emerald-700"
                      : reply.status === "rejected"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-amber-50 text-amber-800"
                  }`}>
                    {reply.status.replace(/_/g, " ")}
                  </span>

                </div>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {reply.text}
                </p>

                {reply.status === "pending_confirmation" ? (
                  <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">

                    <label
                      htmlFor={`reply-field-${reply.replyId}`}
                      className="block text-xs font-medium text-slate-700"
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
                      disabled={decidingReplyId !== null}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                    >
                      <option value="">
                        Select a requirement field
                      </option>

                      {FIELD_IDS.map((fieldId) => (
                        <option key={fieldId} value={fieldId}>
                          {formatFieldLabel(fieldId)}
                        </option>
                      ))}
                    </select>

                    <div className="flex flex-wrap gap-2">

                      <button
                        type="button"
                        onClick={() =>
                          handleReplyDecision(reply, true)
                        }
                        disabled={decidingReplyId !== null}
                        className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        {decidingReplyId === reply.replyId
                          ? "Saving..."
                          : "Accept reply"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleReplyDecision(reply, false)
                        }
                        disabled={decidingReplyId !== null}
                        className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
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
        <div className="mt-6 border-t border-slate-200 pt-5">

          <h4 className="mb-3 text-sm font-semibold text-slate-900">
            Change history
          </h4>

          <div className="space-y-2">
            {changeEvents.map((change) => (
              <article
                key={change.changeId}
                className="rounded-xl border border-slate-200 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-800">
                    {change.fieldId}
                  </span>

                  <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700">
                    {change.changeType.replace(/_/g, " ")}
                  </span>
                </div>

                <p className="mt-2 text-sm text-slate-600">
                  {change.summary}
                </p>
              </article>
            ))}
          </div>
        </div>
      ) : null}

    </section>
  );
}