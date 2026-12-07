"use client";

import { useEffect } from "react";

function collectRanges(items, sourceId, textLength) {
  const ranges = [];

  for (const item of items || []) {
    for (const evidence of item?.evidence || []) {
      if (!evidence || evidence.verified !== true) continue;
      if (sourceId && evidence.sourceId !== sourceId) continue;
      if (!Number.isInteger(evidence.start) || !Number.isInteger(evidence.end)) continue;
      if (evidence.start < 0 || evidence.end <= evidence.start || evidence.end > textLength) continue;

      ranges.push({
        start: evidence.start,
        end: evidence.end,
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
    } else {
      merged.push({
        start: range.start,
        end: range.end,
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
      parts.push(text.slice(cursor, range.start));
    }

    const isActive =
      Boolean(activeEvidenceId) &&
      range.evidenceIds.includes(activeEvidenceId);

    parts.push(
      <mark
        key={`evidence-${range.start}-${range.end}`}
        data-evidence-ids={JSON.stringify(range.evidenceIds)}
        className={`rounded px-0.5 text-slate-900 ${
          isActive
            ? "bg-amber-200 ring-2 ring-sky-400"
            : "bg-amber-100"
        }`}
      >
        {text.slice(range.start, range.end)}
      </mark>
    );

    cursor = range.end;
  }

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }

  return parts.length ? parts : text;
}

export default function OriginalText({
  text = "",
  items = [],
  sourceId,
  activeEvidenceId = null,
  navigationKey = 0,
}) {
  const ranges = collectRanges(items, sourceId, text.length);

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
  }, [activeEvidenceId, navigationKey, text, items, sourceId]);

  return (
    <section
      id="original-client-text"
      className="panel scroll-mt-24 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-slate-900">Original client text</h3>
        <span className="text-xs text-slate-400">
          {ranges.length} evidence range(s) highlighted
        </span>
      </div>

      <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
        {renderHighlightedText(text, ranges, activeEvidenceId)}
      </p>

      {ranges.length === 0 ? (
        <p className="mt-3 text-xs text-slate-400">
          No verified evidence ranges from the original request were available to highlight.
        </p>
      ) : null}
    </section>
  );
}