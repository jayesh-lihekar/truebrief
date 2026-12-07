"use client";

import { useEffect, useMemo, useState } from "react";

const STATUS_STYLES = {
  confirmed: "bg-emerald-50 text-emerald-700",
  unclear: "bg-amber-50 text-amber-800",
  missing: "bg-slate-100 text-slate-600",
  conflicting: "bg-rose-50 text-rose-700",
};

const STATUS_DESCRIPTIONS = {
  confirmed: "Verified value",
  unclear: "Needs clarification",
  missing: "Not found in the request",
  conflicting: "Multiple values need resolution",
};

const STATUS_TITLES = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
  conflicting: "Conflicting",
};

function getTitle(fieldId = "") {
  return fieldId
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function getRequirementDomId(fieldId = "") {
  return `requirement-${encodeURIComponent(fieldId)}`;
}

export default function RequirementList({
  items = [],
  selectedStatus = null,
  navigationKey = 0,
  onClearFilter,
  onEvidenceSelect,
}) {
  const [highlightedFieldId, setHighlightedFieldId] = useState(null);

  const visibleItems = useMemo(() => {
    if (!selectedStatus) return items;
    return items.filter((item) => item.label === selectedStatus);
  }, [items, selectedStatus]);

  useEffect(() => {
    if (!selectedStatus || visibleItems.length === 0) {
      setHighlightedFieldId(null);
      return;
    }

    const firstItem = visibleItems[0];
    setHighlightedFieldId(firstItem.fieldId);

    const target = document.getElementById(
      getRequirementDomId(firstItem.fieldId)
    );

    target?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [selectedStatus, navigationKey, visibleItems]);

  if (!items.length) {
    return <div className="empty-state">No requirement items are available.</div>;
  }

  return (
    <div className="space-y-3">
      {selectedStatus ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
          <p className="text-sm text-slate-600" role="status">
            Showing {visibleItems.length} {STATUS_TITLES[selectedStatus] || selectedStatus} requirement(s)
          </p>

          <button
            type="button"
            onClick={onClearFilter}
            className="text-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-950"
          >
            Show all requirements
          </button>
        </div>
      ) : null}

      {visibleItems.length === 0 ? (
        <div className="empty-state">
          No {STATUS_TITLES[selectedStatus] || selectedStatus} requirements were found.
        </div>
      ) : (
        visibleItems.map((item) => (
          <article
            key={item.fieldId}
            id={getRequirementDomId(item.fieldId)}
            className={`panel scroll-mt-24 p-4 transition sm:p-5 ${
              highlightedFieldId === item.fieldId
                ? "bg-sky-50/40 ring-2 ring-sky-300"
                : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-900">
                {getTitle(item.fieldId)}
              </h3>

              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                  STATUS_STYLES[item.label] || STATUS_STYLES.missing
                }`}
              >
                {item.label}
              </span>
            </div>

            <p className="mt-2 text-xs text-slate-500">
              {STATUS_DESCRIPTIONS[item.label] || "Status not classified"}
            </p>

            {item.value ? (
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">
                {item.value}
              </p>
            ) : null}

            {Array.isArray(item.evidence) && item.evidence.length > 0 ? (
              <div className="mt-3 space-y-2">
                {item.evidence.map((entry) => {
                  const canNavigate = entry.verified === true && Boolean(entry.evidenceId);

                  return (
                    <blockquote
                      key={entry.evidenceId}
                      className="rounded-xl border-l-2 border-slate-300 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600"
                    >
                      <button
                        type="button"
                        disabled={!canNavigate}
                        onClick={() => onEvidenceSelect?.(entry.evidenceId)}
                        className="block w-full text-left disabled:cursor-default"
                        aria-label={
                          canNavigate
                            ? "View this verified evidence in the original client text"
                            : "Unverified evidence"
                        }
                      >
                        <span className="block">
                          {"\u201C"}{entry.quote}{"\u201D"}
                        </span>

                        <span className="mt-1 block text-xs text-slate-400">
                          {entry.verified
                            ? <>Verified source evidence {"\u00B7"} View in original text</>
                            : "Unverified"}
                        </span>
                      </button>
                    </blockquote>
                  );
                })}
              </div>
            ) : null}

            {Array.isArray(item.notes) && item.notes.length > 0 ? (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-500">
                {item.notes.map((note, index) => (
                  <li key={`${item.fieldId}-note-${index}`}>{note}</li>
                ))}
              </ul>
            ) : null}
          </article>
        ))
      )}
    </div>
  );
}