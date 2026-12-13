"use client";

import { useEffect } from "react";
import { getFieldLabel } from "../engine/data/domains.js";

const HIGHLIGHT_STYLES = {
  confirmed:
    "bg-[var(--tb-confirmed-bg)] text-[var(--tb-confirmed-ink)] border-b-2 border-[var(--tb-confirmed-dot)]",
  unclear:
    "bg-[var(--tb-unclear-bg)] text-[var(--tb-unclear-ink)] border-b-2 border-[var(--tb-unclear-dot)]",
  conflicting:
    "bg-[var(--tb-conflicting-bg)] text-[var(--tb-conflicting-ink)] border-b-2 border-[var(--tb-conflicting-dot)]",
};

function collectRangesForSource(items, sourceId, textLength, domain) {
  const ranges = [];

  for (const item of items || []) {
    for (const evidence of item?.evidence || []) {
      if (!evidence || evidence.verified !== true) continue;
      if (sourceId && evidence.sourceId !== sourceId) continue;
      if (
        !Number.isInteger(evidence.start) ||
        !Number.isInteger(evidence.end)
      ) {
        continue;
      }
      if (
        evidence.start < 0 ||
        evidence.end <= evidence.start ||
        evidence.end > textLength
      ) {
        continue;
      }

      ranges.push({
        start: evidence.start,
        end: evidence.end,
        label: item.label,
        fieldLabel: getFieldLabel(item.fieldId, domain),
        evidenceId: evidence.evidenceId,
      });
    }
  }

  ranges.sort((a, b) => a.start - b.start || b.end - a.end);

  const merged = [];
  for (const range of ranges) {
    const previous = merged[merged.length - 1];
    if (previous && range.start < previous.end) {
      previous.end = Math.max(previous.end, range.end);
      if (
        range.evidenceId &&
        !previous.evidenceIds.includes(range.evidenceId)
      ) {
        previous.evidenceIds.push(range.evidenceId);
      }
      if (!previous.fieldLabels.includes(range.fieldLabel)) {
        previous.fieldLabels.push(range.fieldLabel);
      }
    } else {
      merged.push({
        start: range.start,
        end: range.end,
        label: range.label,
        fieldLabels: [range.fieldLabel],
        evidenceIds: range.evidenceId ? [range.evidenceId] : [],
      });
    }
  }

  return merged;
}

function renderHighlightedText(text, ranges, activeEvidenceId) {
  const parts = [];
  let cursor = 0;

  for (const range of ranges) {
    if (range.start > cursor) {
      parts.push(
        <span key={`plain-${cursor}-${range.start}`}>
          {text.slice(cursor, range.start)}
        </span>
      );
    }

    const isActive =
      Boolean(activeEvidenceId) &&
      range.evidenceIds.includes(activeEvidenceId);

    parts.push(
      <mark
        key={`evidence-${range.start}-${range.end}`}
        data-evidence-ids={JSON.stringify(range.evidenceIds)}
        title={`${range.fieldLabels.join(", ")} (${range.label})`}
        className={`rounded-[3px] px-1 py-0.5 transition-shadow ${
          HIGHLIGHT_STYLES[range.label] ?? ""
        } ${isActive ? "ring-2 ring-[var(--tb-forest)]" : ""}`}
      >
        {text.slice(range.start, range.end)}
      </mark>
    );

    cursor = range.end;
  }

  if (cursor < text.length) {
    parts.push(
      <span key={`plain-${cursor}-${text.length}`}>
        {text.slice(cursor)}
      </span>
    );
  }

  return parts.length ? parts : text;
}

export default function OriginalText({
  sourceSegments = [],
  text = "",
  sourceId,
  items = [],
  domain,
  activeEvidenceId = null,
  navigationKey = 0,
}) {
  const normalizedSegments =
    sourceSegments.length > 0
      ? sourceSegments
      : text
        ? [
            {
              sourceId: sourceId || "source-original",
              sourceType: "original",
              sequence: 0,
              text,
              acceptedForAnalysis: true,
            },
          ]
        : [];

  useEffect(() => {
    if (!activeEvidenceId) return;

    const targets = Array.from(
      document.querySelectorAll("[data-evidence-ids]")
    );

    const target = targets.find((element) => {
      try {
        const ids = JSON.parse(
          element.getAttribute("data-evidence-ids") || "[]"
        );
        return ids.includes(activeEvidenceId);
      } catch {
        return false;
      }
    });

    target?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [activeEvidenceId, navigationKey, sourceSegments, text, items, sourceId]);

  if (!normalizedSegments.length) return null;

  return (
    <section
      id="original-client-text"
      className="scroll-mt-24 rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-subtle)] p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-[16px] font-semibold text-[var(--tb-ink)]">
            Source Evidence Highlights
          </h3>
          <p className="text-[12px] text-[var(--tb-ink-secondary)]">
            Original client text remains immutable. Highlighted spans map directly to verified requirement quotes.
          </p>
        </div>

        <div className="flex items-center gap-2 text-[11.5px]">
          <span className="rounded-full bg-[var(--tb-confirmed-bg)] px-2 py-0.5 font-medium text-[var(--tb-confirmed-ink)]">
            Confirmed
          </span>
          <span className="rounded-full bg-[var(--tb-unclear-bg)] px-2 py-0.5 font-medium text-[var(--tb-unclear-ink)]">
            Unclear
          </span>
          <span className="rounded-full bg-[var(--tb-conflicting-bg)] px-2 py-0.5 font-medium text-[var(--tb-conflicting-ink)]">
            Conflicting
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {normalizedSegments.map((source) => {
          const ranges = collectRangesForSource(
            items,
            source.sourceId,
            source.text.length,
            domain
          );
          return (
            <div
              key={source.sourceId}
              className="rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] p-3.5"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tb-ink-muted)]">
                  {source.sourceType === "original"
                    ? "Original Client Request"
                    : `Client Reply #${source.sequence}`}
                </span>
                <span className="text-[11px] text-[var(--tb-ink-muted)]">
                  {ranges.length} evidence range(s) highlighted
                </span>
              </div>
              <p className="whitespace-pre-wrap break-words text-[13.5px] leading-[1.6] text-[var(--tb-ink)]">
                {renderHighlightedText(source.text, ranges, activeEvidenceId)}
              </p>
              {ranges.length === 0 ? (
                <p className="mt-2 text-[11.5px] text-[var(--tb-ink-muted)]">
                  No verified evidence ranges from this message were available to highlight.
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
