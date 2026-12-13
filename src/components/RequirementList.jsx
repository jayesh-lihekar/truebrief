"use client";

import { useEffect, useMemo } from "react";
import { getFieldDefinition } from "../engine/data/fields.js";
import { getFieldLabel } from "../engine/data/domains.js";
import { SolidStatusIcon } from "./Icons.jsx";

const STATUS_META = {
  confirmed: {
    label: "Confirmed",
    description: "Verified value",
    badgeClass:
      "bg-[var(--tb-confirmed-bg)] text-[var(--tb-confirmed-ink)] border-[var(--tb-confirmed-border)]",
  },
  unclear: {
    label: "Unclear",
    description: "Needs clarification",
    badgeClass:
      "bg-[var(--tb-unclear-bg)] text-[var(--tb-unclear-ink)] border-[var(--tb-unclear-border)]",
  },
  missing: {
    label: "Missing",
    description: "Not found in the request",
    badgeClass:
      "bg-[var(--tb-missing-bg)] text-[var(--tb-missing-ink)] border-[var(--tb-missing-border)]",
  },
  conflicting: {
    label: "Conflicting",
    description: "Multiple values need resolution",
    badgeClass:
      "bg-[var(--tb-conflicting-bg)] text-[var(--tb-conflicting-ink)] border-[var(--tb-conflicting-border)]",
  },
};

function getTitle(fieldId = "", domain) {
  return (
    getFieldLabel(fieldId, domain) ??
    fieldId
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/^./, (letter) => letter.toUpperCase())
  );
}

function getRequirementDomId(fieldId = "") {
  return `requirement-${encodeURIComponent(fieldId)}`;
}

export default function RequirementList({
  items = [],
  domain,
  selectedStatus = null,
  navigationKey = 0,
  onSelectFilter,
  onClearFilter,
  onEvidenceSelect,
}) {
  const activeFilter = selectedStatus || "all";

  const visibleItems = useMemo(() => {
    if (!selectedStatus) return items;
    return items.filter((item) => item.label === selectedStatus);
  }, [items, selectedStatus]);

  const highlightedFieldId =
    selectedStatus && visibleItems.length > 0 ? visibleItems[0].fieldId : null;

  useEffect(() => {
    if (!selectedStatus || visibleItems.length === 0) {
      return;
    }

    const firstItem = visibleItems[0];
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

  const filters = [
    { id: null, key: "all", label: `All (${items.length})` },
    {
      id: "confirmed",
      key: "confirmed",
      label: `Confirmed (${items.filter((i) => i.label === "confirmed").length})`,
    },
    {
      id: "unclear",
      key: "unclear",
      label: `Unclear (${items.filter((i) => i.label === "unclear").length})`,
    },
    {
      id: "missing",
      key: "missing",
      label: `Missing (${items.filter((i) => i.label === "missing").length})`,
    },
    {
      id: "conflicting",
      key: "conflicting",
      label: `Conflicting (${items.filter((i) => i.label === "conflicting").length})`,
    },
  ];

  const activeMeta = selectedStatus ? STATUS_META[selectedStatus] : null;

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {filters.map((entry) => {
          const active = activeFilter === entry.key;
          return (
            <button
              key={entry.key}
              type="button"
              onClick={() => {
                if (entry.id === null) {
                  onClearFilter?.();
                } else {
                  onSelectFilter?.(entry.id);
                }
              }}
              className={`tb-btn-press cursor-pointer rounded-full border px-3 py-1 text-[12px] font-medium transition-colors duration-200 ${
                active
                  ? "border-[var(--tb-forest)] bg-[var(--tb-forest)] text-white shadow-xs"
                  : "border-[var(--tb-border)] bg-[var(--tb-surface-pure)] text-[var(--tb-ink-secondary)] hover:border-[var(--tb-border-strong)] hover:bg-[var(--tb-surface-muted)]"
              }`}
            >
              {entry.label}
            </button>
          );
        })}
      </div>

      {selectedStatus ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface-subtle)] px-4 py-2.5">
          <p className="text-[13px] text-[var(--tb-ink-secondary)]" role="status">
            Showing {visibleItems.length}{" "}
            {activeMeta?.label || selectedStatus} requirement(s)
          </p>
          <button
            type="button"
            onClick={onClearFilter}
            className="cursor-pointer text-[13px] font-medium text-[var(--tb-forest)] underline underline-offset-4 hover:opacity-80"
          >
            Show all requirements
          </button>
        </div>
      ) : null}

      {visibleItems.length === 0 ? (
        <div className="empty-state tb-result-reveal">
          No {activeMeta?.label || selectedStatus} requirements were found.
        </div>
      ) : (
        <div key={activeFilter} className="space-y-2.5">
          {visibleItems.map((item, index) => {
            const meta = STATUS_META[item.label] ?? STATUS_META.missing;

            return (
              <article
                key={item.fieldId}
                id={getRequirementDomId(item.fieldId)}
                style={{ "--stagger-idx": index }}
                className={`tb-stagger-item tb-card-interactive scroll-mt-24 rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] p-3.5 ${
                  highlightedFieldId === item.fieldId
                    ? "ring-2 ring-[var(--tb-forest)]/45"
                    : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <SolidStatusIcon
                      variant={item.label}
                      className="h-[18px] w-[18px] transition-transform duration-200"
                    />
                    <h3 className="text-[14px] font-semibold text-[var(--tb-ink)]">
                      {getTitle(item.fieldId, domain)}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {item.source === "ai_verified" || item.source === "mixed" ? (
                      <span
                        title="Suggested by AI and checked against the exact words in the text. Confirm with the client."
                        className="rounded-full border border-[var(--tb-forest-soft-border)] bg-[var(--tb-forest-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--tb-forest)]"
                      >
                        {item.source === "mixed" ? "Rules + AI" : "AI-verified"}
                      </span>
                    ) : null}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold transition-colors duration-200 ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                </div>

                <p className="mt-1.5 text-[11.5px] text-[var(--tb-ink-muted)]">
                  {meta.description}
                </p>

                {item.value ? (
                  <p className="mt-2 whitespace-pre-wrap break-words text-[13.5px] font-medium text-[var(--tb-ink)]">
                    {item.value}
                  </p>
                ) : null}

                {Array.isArray(item.evidence) && item.evidence.length > 0 ? (
                  <div className="mt-2.5 space-y-2">
                    {item.evidence.map((entry) => {
                      const canNavigate =
                        entry.verified === true && Boolean(entry.evidenceId);

                      return (
                        <blockquote
                          key={entry.evidenceId}
                          className="rounded-[8px] border border-[var(--tb-border)] border-l-2 border-l-[var(--tb-forest)] bg-[var(--tb-surface-subtle)] px-3 py-2 text-[12.5px] leading-[1.5] text-[var(--tb-ink-secondary)]"
                        >
                          <button
                            type="button"
                            disabled={!canNavigate}
                            onClick={() => onEvidenceSelect?.(entry.evidenceId)}
                            className="block w-full cursor-pointer text-left disabled:cursor-default"
                            aria-label={
                              canNavigate
                                ? "View this verified evidence in the original client text"
                                : "Unverified evidence"
                            }
                          >
                            <span className="block break-words text-[var(--tb-ink)]">
                              {"\u201C"}
                              {entry.quote}
                              {"\u201D"}
                            </span>

                            <span className="mt-1 block text-[11px] text-[var(--tb-ink-muted)]">
                              {entry.verified ? (
                                <>
                                  Verified source evidence [{entry.start}:
                                  {entry.end}] {"\u00B7"} View in original text
                                </>
                              ) : (
                                "Unverified"
                              )}
                            </span>
                          </button>
                        </blockquote>
                      );
                    })}
                  </div>
                ) : null}

                {Array.isArray(item.notes) && item.notes.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] leading-[1.5] text-[var(--tb-ink-secondary)]">
                    {item.notes.map((note, noteIndex) => (
                      <li key={`${item.fieldId}-note-${noteIndex}`}>{note}</li>
                    ))}
                  </ul>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
