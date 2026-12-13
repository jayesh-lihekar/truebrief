"use client";

import { useRef, useState } from "react";
import { extractFile } from "../lib/api/client.js";
import { MAX_INPUT_CHARS } from "../shared/constants.js";
import { ArrowRightIcon, FileTextIcon, SparklesIcon } from "./Icons.jsx";

export default function RequestInput({
  value,
  onChange,
  onClear,
  onAnalyze,
  onNewBrief,
  onSaveBrief,
  savedNotice = false,
  isComplete = false,
  hasResults = false,
  onSubmit,
  isAnalyzing = false,
  isLoading = false,
  error = "",
  maxChars = MAX_INPUT_CHARS,
  aiAvailable = false,
  useAI = false,
  onToggleAI,
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const busy = isAnalyzing || isLoading || isUploading;
  const charCount = value.length;
  const remaining = maxChars - charCount;
  const submitHandler = onAnalyze || onSubmit;

  async function handleFile(file) {
    if (!file || busy) return;
    setUploadMessage(null);
    setIsUploading(true);
    try {
      const result = await extractFile(file);
      const text = String(result?.text ?? "");
      onChange(text.slice(0, maxChars));
      if (text.length > maxChars) {
        setUploadMessage({
          tone: "warn",
          text: `${result.fileName || file.name} has ${text.length.toLocaleString("en-US")} characters. Only the first ${maxChars.toLocaleString("en-US")} were added. Please check the text and trim it if needed.`,
        });
      } else {
        setUploadMessage({
          tone: "ok",
          text: `Text added from ${result.fileName || file.name}. Review it, then click Analyze Request.`,
        });
      }
    } catch (uploadError) {
      setUploadMessage({
        tone: "error",
        text: uploadError?.message || "The file could not be read. Please try another file.",
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    handleFile(event.dataTransfer?.files?.[0]);
  }

  function handleSubmit(event) {
    event.preventDefault();
    submitHandler?.();
  }

  return (
    <section
      aria-labelledby="create-brief-heading"
      className="tb-enter-card-left flex w-full shrink-0 flex-col rounded-[16px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-5 shadow-[var(--tb-shadow-card)] w-full"
    >
      <h1
        id="create-brief-heading"
        className="font-serif text-[23px] font-semibold leading-[1.2] tracking-[-0.015em] text-[var(--tb-ink)]"
      >
        Create a Project Brief
      </h1>
      <p className="mt-2 text-[13px] leading-[1.48] text-[var(--tb-ink-secondary)]">
        Paste your client&apos;s request and let TrueBrief analyze it, extract
        key details, and create a clear project brief.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-1 flex-col">
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!busy) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-1 flex-col overflow-hidden rounded-[12px] border bg-[var(--tb-surface-pure)] transition-[border-color,box-shadow] duration-200 focus-within:border-[var(--tb-forest)] focus-within:shadow-[0_0_0_3px_rgba(30,77,59,0.08)] ${
            isDragging ? "border-[var(--tb-forest)] border-dashed" : "border-[var(--tb-border)]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-y-1 border-b border-[var(--tb-border)] bg-[var(--tb-surface-subtle)] px-3.5 py-2.5">
            <label
              htmlFor="client-request-textarea"
              className="flex items-center gap-2 whitespace-nowrap text-[13.5px] font-semibold text-[var(--tb-ink)]"
            >
              <FileTextIcon className="h-4 w-4 text-[var(--tb-ink-secondary)]" />
              <span>Client Request</span>
            </label>
            {/* Small screens: the actions get their own row with 44px tap targets. */}
            <div className="flex w-full flex-wrap items-center gap-x-3 sm:w-auto">
              {isComplete ? (
                <button
                  type="button"
                  onClick={onSaveBrief}
                  disabled={busy}
                  className="tb-btn-press inline-flex h-11 items-center gap-1 whitespace-nowrap rounded-[7px] sm:h-7 border border-[var(--tb-border-strong)] bg-[var(--tb-surface-pure)] px-2.5 text-[12px] font-medium text-[var(--tb-ink)] hover:bg-[var(--tb-surface-muted)] disabled:opacity-50"
                >
                  {savedNotice ? "✓ Saved" : "Save Brief"}
                </button>
              ) : null}
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.pdf,.docx,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => handleFile(event.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
                className="tb-btn-press min-h-11 cursor-pointer whitespace-nowrap text-[13px] font-medium text-[var(--tb-ink-secondary)] sm:min-h-0 hover:text-[var(--tb-ink)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isUploading ? "Reading file..." : "Upload file"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadMessage(null);
                  onClear?.();
                }}
                disabled={(charCount === 0 && !hasResults) || busy}
                className="tb-btn-press min-h-11 cursor-pointer whitespace-nowrap text-[13px] font-medium text-[var(--tb-ink-secondary)] sm:min-h-0 hover:text-[var(--tb-ink)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Clear
              </button>
              {isComplete ? (
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tb-confirmed-border)] bg-[var(--tb-confirmed-bg)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--tb-confirmed-ink)]"
                >
                  <span aria-hidden="true">✓</span>
                  Complete
                </span>
              ) : null}
            </div>
          </div>

          <textarea
            id="client-request-textarea"
            aria-label="Client request text"
            value={value}
            onChange={(event) => onChange(event.target.value.slice(0, maxChars))}
            maxLength={maxChars}
            rows={8}
            placeholder="Paste the client's email, message, or brief notes here, or drop a .txt, .pdf or .docx file..."
            className="min-h-[280px] w-full flex-1 resize-y border-0 bg-[var(--tb-surface-pure)] px-3.5 pt-3 pb-1 text-[13.5px] leading-[1.55] text-[var(--tb-ink)] placeholder:text-[var(--tb-ink-muted)] focus:outline-none"
          />

          <div className="flex items-center justify-end bg-[var(--tb-surface-pure)] px-3.5 pt-1 pb-2.5">
            <span
              className={`text-[11.5px] tabular-nums transition-colors duration-200 ${
                remaining < 100
                  ? "font-medium text-[var(--tb-unclear-ink)]"
                  : "text-[var(--tb-ink-muted)]"
              }`}
            >
              {charCount.toLocaleString("en-US")} /{" "}
              {maxChars.toLocaleString("en-US")}
            </span>
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="tb-result-reveal mt-2.5 rounded-[8px] border border-[var(--tb-missing-border)] bg-[var(--tb-missing-bg)] px-3 py-2 text-[12.5px] text-[var(--tb-missing-ink)]"
          >
            {error}
          </p>
        ) : null}

        {uploadMessage ? (
          <p
            role={uploadMessage.tone === "error" ? "alert" : "status"}
            className={`tb-result-reveal mt-2.5 rounded-[8px] border px-3 py-2 text-[12.5px] ${
              uploadMessage.tone === "error"
                ? "border-[var(--tb-missing-border)] bg-[var(--tb-missing-bg)] text-[var(--tb-missing-ink)]"
                : uploadMessage.tone === "warn"
                  ? "border-[var(--tb-unclear-border)] bg-[var(--tb-unclear-bg)] text-[var(--tb-unclear-ink)]"
                  : "border-[var(--tb-confirmed-border)] bg-[var(--tb-confirmed-bg)] text-[var(--tb-confirmed-ink)]"
            }`}
          >
            {uploadMessage.text}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        <label
          className={`mr-auto inline-flex items-center gap-2 text-[13px] ${
            aiAvailable ? "cursor-pointer text-[var(--tb-ink)]" : "cursor-not-allowed text-[var(--tb-ink-muted)]"
          }`}
          title={aiAvailable ? "Use AI to find details the rules may miss. AI suggestions are always marked Unclear." : "AI assist is not set up on the server."}
        >
          <input
            type="checkbox"
            checked={aiAvailable && useAI}
            disabled={!aiAvailable || busy}
            onChange={(event) => onToggleAI?.(event.target.checked)}
            className="h-4 w-4 accent-[var(--tb-forest)]"
          />
          <span>{aiAvailable ? "AI assist" : "AI assist (not available)"}</span>
        </label>
        <button
          type="submit"
          disabled={busy || value.trim().length === 0}
          className="tb-btn-press group relative inline-flex h-[46px] min-w-[190px] w-auto cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[10px] bg-[var(--tb-forest)] px-4 text-[14.5px] font-medium text-white shadow-xs hover:bg-[var(--tb-forest-hover)] hover:shadow-md active:bg-[var(--tb-forest-active)] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {busy && (
            <span
              aria-hidden="true"
              className="tb-progress-sweep pointer-events-none absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-transparent via-white/15 to-transparent"
            />
          )}
          <SparklesIcon
            className={`h-4 w-4 transition-transform duration-200 ${
              busy
                ? "tb-sparkle-active"
                : "group-hover:scale-110 group-hover:rotate-6"
            }`}
          />
          <span>{busy ? "Analyzing Request..." : "Analyze Request"}</span>
          <ArrowRightIcon
            className={`h-4 w-4 transition-transform duration-200 ${
              busy ? "translate-x-0.5 opacity-80" : "group-hover:translate-x-1"
            }`}
          />
        </button>
        {isComplete ? (
          <button
            type="button"
            onClick={onNewBrief}
            disabled={busy}
            className="tb-btn-press inline-flex h-[46px] min-w-[150px] cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[var(--tb-border-strong)] bg-[var(--tb-surface-pure)] px-4 text-[14px] font-semibold text-[var(--tb-ink)] hover:bg-[var(--tb-surface-muted)] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span aria-hidden="true" className="text-[17px] leading-none">+</span>
            New Brief
          </button>
        ) : null}
        </div>
      </form>
    </section>
  );
}
