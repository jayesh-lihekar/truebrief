"use client";

import { useEffect, useRef, useState } from "react";
import { getFieldDefinition } from "../engine/data/fields.js";
import { getFieldLabel } from "../engine/data/domains.js";
import {
  BoxIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  FileTextIcon,
  HelpCircleIcon,
  ListChecksIcon,
  PencilIcon,
  SolidStatusIcon,
} from "./Icons.jsx";
import ExportMenu from "./ExportMenu.jsx";
import OriginalText from "./OriginalText.jsx";
import RequirementList from "./RequirementList.jsx";

const TABS = [
  { id: "brief", label: "Project Brief", Icon: FileTextIcon },
  { id: "requirements", label: "Requirements", Icon: ListChecksIcon },
  { id: "deliverables", label: "Deliverables", Icon: BoxIcon },
  { id: "questions", label: "Open Questions", Icon: HelpCircleIcon },
];

const FIRST_QUESTIONS = 3;

const PRIORITY_BADGES = {
  high: "bg-[var(--tb-missing-bg)] text-[var(--tb-missing-ink)] border-[var(--tb-missing-border)]",
  medium:
    "bg-[var(--tb-unclear-bg)] text-[var(--tb-unclear-ink)] border-[var(--tb-unclear-border)]",
  low: "bg-[var(--tb-surface-muted)] text-[var(--tb-ink-secondary)] border-[var(--tb-border)]",
};

function getProcessingModeMeta(analysis) {
  if (analysis?.usedAI && analysis?.processingMode === "ai_assisted") {
    return {
      label: "AI assist used",
      title: "Generated with server-side AI assistance and verified against quotes",
      badgeClass:
        "border-[var(--tb-forest-soft-border)] bg-[var(--tb-forest-soft)] text-[var(--tb-forest)]",
    };
  }
  if (analysis?.processingMode === "rules_fallback") {
    return {
      label: `Rules-only (${FALLBACK_REASON_TEXT[analysis.fallbackReason] ?? "AI unavailable"})`,
      title: "AI was unavailable; deterministic rules-only fallback ran",
      badgeClass:
        "border-[var(--tb-unclear-border)] bg-[var(--tb-unclear-bg)] text-[var(--tb-unclear-ink)]",
    };
  }
  return {
    label: "Rules-only",
    title: "Analyzed deterministically with rule detectors without AI",
    badgeClass:
      "border-[var(--tb-border)] bg-[var(--tb-surface-muted)] text-[var(--tb-ink-secondary)]",
  };
}

const FALLBACK_REASON_TEXT = {
  missing_key: "AI is not set up on the server",
  timeout: "the AI service took too long",
  network_error: "the AI service could not be reached",
  quota_exceeded: "the AI usage limit was reached",
  invalid_json: "the AI reply could not be read",
  schema_mismatch: "the AI reply was in the wrong format",
  ai_error: "the AI service returned an error",
};

function formatBriefForCopy(analysis) {
  if (!analysis) return "";
  const lines = [
    "# Project Brief",
    "",
    "## Project Overview",
    analysis.projectBrief,
    "",
    "## Summary",
    `- Confirmed: ${analysis.counts.confirmed}`,
    `- Unclear: ${analysis.counts.unclear}`,
    `- Missing: ${analysis.counts.missing}`,
    `- Conflicting: ${analysis.counts.conflicting}`,
    "",
  ];

  const confirmed = analysis.items.filter((i) => i.label === "confirmed");
  if (confirmed.length > 0) {
    lines.push("## Confirmed Requirements");
    for (const item of confirmed) {
      const def = getFieldDefinition(item.fieldId);
      lines.push(`- ${getFieldLabel(item.fieldId, analysis.domain)}: ${item.value}`);
    }
    lines.push("");
  }

  if (analysis.questions.length > 0) {
    lines.push("## Clarification Questions");
    analysis.questions.forEach((q, idx) => {
      lines.push(`${idx + 1}. [${q.priority.toUpperCase()}] ${q.text}`);
    });
  }

  return lines.join("\n");
}

function AnalysisSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Analyzing client request"
      className="tb-panel-enter mt-5 flex flex-col"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="tb-shimmer h-7 w-40 rounded-[8px] bg-[var(--tb-surface-muted)]" />
          <div className="tb-shimmer h-4 w-72 max-w-full rounded-[6px] bg-[var(--tb-surface-muted)]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="tb-shimmer h-9 w-[74px] rounded-[8px] bg-[var(--tb-surface-muted)]" />
          <div className="tb-shimmer h-9 w-[80px] rounded-[8px] bg-[var(--tb-forest-soft)]" />
        </div>
      </div>

      <div className="mt-4 flex items-start gap-3.5 rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-subtle)] p-4">
        <div className="tb-shimmer h-11 w-11 shrink-0 rounded-[10px] bg-[var(--tb-forest-soft)]" />
        <div className="flex-1 space-y-2">
          <div className="tb-shimmer h-5 w-36 rounded-[6px] bg-[var(--tb-surface-muted)]" />
          <div className="tb-shimmer h-4 w-full rounded-[6px] bg-[var(--tb-surface-muted)]" />
          <div className="tb-shimmer h-4 w-4/5 rounded-[6px] bg-[var(--tb-surface-muted)]" />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="tb-shimmer h-[76px] rounded-[12px] border border-[var(--tb-confirmed-border)] bg-[var(--tb-confirmed-bg)]" />
        <div className="tb-shimmer h-[76px] rounded-[12px] border border-[var(--tb-unclear-border)] bg-[var(--tb-unclear-bg)]" />
        <div className="tb-shimmer h-[76px] rounded-[12px] border border-[var(--tb-missing-border)] bg-[var(--tb-missing-bg)]" />
        <div className="tb-shimmer h-[76px] rounded-[12px] border border-[var(--tb-conflicting-border)] bg-[var(--tb-conflicting-bg)]" />
      </div>

      <div className="mt-5 space-y-2.5">
        <div className="tb-shimmer mb-3 h-5 w-44 rounded-[6px] bg-[var(--tb-surface-muted)]" />
        <div className="tb-shimmer h-[44px] rounded-[10px] border border-[var(--tb-confirmed-border)] bg-[var(--tb-confirmed-bar)]" />
        <div className="tb-shimmer h-[44px] rounded-[10px] border border-[var(--tb-unclear-border)] bg-[var(--tb-unclear-bar)]" />
        <div className="tb-shimmer h-[44px] rounded-[10px] border border-[var(--tb-missing-border)] bg-[var(--tb-missing-bar)]" />
      </div>
    </div>
  );
}

function RequirementAccordionGroup({
  variant,
  title,
  items,
  domain,
  isOpen,
  onToggle,
  barClass,
  borderClass,
  staggerIndex = 0,
}) {
  return (
    <details
      open={isOpen}
      onToggle={(event) => onToggle?.(event.currentTarget.open)}
      style={{ "--stagger-idx": staggerIndex }}
      className={`tb-accordion-details tb-stagger-item overflow-hidden rounded-[10px] border transition-colors duration-200 ${borderClass} ${barClass}`}
    >
      <summary className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 select-none transition-opacity duration-150 hover:opacity-90">
        <span className="flex items-center gap-2.5">
          <SolidStatusIcon variant={variant} className="h-[20px] w-[20px] shrink-0" />
          <span className="text-[13.5px] font-semibold text-[var(--tb-ink)]">
            {title} ({items.length})
          </span>
        </span>
        <ChevronDownIcon className="tb-chevron h-4 w-4 shrink-0 text-[var(--tb-ink-secondary)]" />
      </summary>

      <div className="border-t border-[var(--tb-border)] bg-[var(--tb-surface-pure)] px-3.5 py-3">
        {items.length === 0 ? (
          <p className="text-[12.5px] text-[var(--tb-ink-muted)]">
            No items in this category.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {items.map((item, idx) => {
              const def = getFieldDefinition(item.fieldId);
              return (
                <li
                  key={item.fieldId}
                  style={{ "--stagger-idx": idx }}
                  className="tb-stagger-item tb-card-interactive rounded-[8px] border border-[var(--tb-border)] bg-[var(--tb-surface)] px-3 py-2.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[var(--tb-ink)]">
                      {getFieldLabel(item.fieldId, domain)}
                    </span>
                    {item.value && (
                      <span className="text-[12.5px] font-medium text-[var(--tb-confirmed-ink)]">
                        {item.value}
                      </span>
                    )}
                  </div>
                  {item.notes?.length > 0 && (
                    <p className="mt-1 text-[12px] text-[var(--tb-ink-secondary)]">
                      {item.notes.join(" ")}
                    </p>
                  )}
                  {item.evidence?.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {item.evidence.map((ev) => (
                        <span
                          key={ev.evidenceId}
                          className="rounded-[6px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] px-2 py-0.5 text-[11.5px] text-[var(--tb-ink-secondary)]"
                        >
                          &ldquo;{ev.quote}&rdquo;
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </details>
  );
}

export default function OutputTabs({
  briefState,
  analysis,
  sourceText = "",
  activeTab: controlledActiveTab,
  onTabChange,
  selectedStatus = null,
  onSelectStatus,
  onClearStatusFilter,
  requirementNavigationKey = 0,
  activeEvidenceId = null,
  evidenceNavigationKey = 0,
  onEvidenceSelect,
  isAnalyzing = false,
  onUpdateBriefOverview,
  onToggleChecklistItem,
  onSendBrief,
}) {
  const [internalTab, setInternalTab] = useState("brief");
  const activeTab = controlledActiveTab || internalTab;
  const setActiveTab = onTabChange || setInternalTab;

  const [editingAnalysisId, setEditingAnalysisId] = useState(null);
  const [draftBrief, setDraftBrief] = useState("");
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);
  const [showAllQuestions, setShowAllQuestions] = useState(false);
  const [openAccordions, setOpenAccordions] = useState({
    confirmed: false,
    unclear: false,
    missing: false,
    conflicting: false,
  });
  const [selectedQuestionId, setSelectedQuestionId] = useState(null);
  const [tabIndicator, setTabIndicator] = useState(null);

  const tablistRef = useRef(null);
  const tabRefs = useRef([]);

  useEffect(() => {
    function measureActiveTab() {
      const activeIndex = TABS.findIndex((t) => t.id === activeTab);
      const tabEl = tabRefs.current[activeIndex];
      if (!tabEl) return;

      setTabIndicator({
        x: tabEl.offsetLeft,
        width: tabEl.offsetWidth,
      });
    }

    measureActiveTab();
    const activeIndex = TABS.findIndex((t) => t.id === activeTab);
    tabRefs.current[activeIndex]?.scrollIntoView?.({
      block: "nearest",
      inline: "nearest",
    });

    window.addEventListener("resize", measureActiveTab);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measureActiveTab)
        : null;
    if (observer && tablistRef.current) {
      observer.observe(tablistRef.current);
    }

    return () => {
      window.removeEventListener("resize", measureActiveTab);
      observer?.disconnect();
    };
  }, [activeTab]);

  if (!analysis) {
    return null;
  }

  const confirmedItems = analysis.items.filter((i) => i.label === "confirmed");
  const unclearItems = analysis.items.filter((i) => i.label === "unclear");
  const missingItems = analysis.items.filter((i) => i.label === "missing");
  const conflictingItems = analysis.items.filter(
    (i) => i.label === "conflicting"
  );

  const deliverablesList = (analysis.checklist || []).filter(
    (item) => item.group === "deliverable"
  );
  const resolveBeforeStartList = (analysis.checklist || []).filter(
    (item) => item.group === "resolve_before_start"
  );

  const isEditingBrief = editingAnalysisId === analysis.analysisId;
  const modeMeta = getProcessingModeMeta(analysis);
  const originalSource = (analysis.sourceSegments || []).find(
    (source) => source.sourceType === "original"
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextId = TABS[nextIndex].id;
      if (nextId === "requirements") {
        onClearStatusFilter?.();
      }
      setActiveTab(nextId);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleEditToggle() {
    if (isEditingBrief) {
      if (draftBrief.trim()) {
        onUpdateBriefOverview?.(draftBrief.trim());
      }
      setEditingAnalysisId(null);
    } else {
      setDraftBrief(analysis.projectBrief);
      setEditingAnalysisId(analysis.analysisId);
    }
  }

  async function handleCopyBrief() {
    try {
      await navigator.clipboard.writeText(formatBriefForCopy(analysis));
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  }

  async function handleCopyQuestions() {
    if (!analysis.questions?.length) return;
    const text = analysis.questions
      .slice(0, showAllQuestions ? undefined : FIRST_QUESTIONS)
      .map((q, idx) => `${idx + 1}. ${q.text}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedQuestions(true);
      setTimeout(() => setCopiedQuestions(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleSummaryCardClick(category) {
    if (onSelectStatus) {
      onSelectStatus(category);
      return;
    }
    setOpenAccordions((prev) => ({
      ...prev,
      [category]: true,
    }));
  }

  return (
    <section
      aria-label="Analysis results"
      className="tb-enter-card-right flex min-w-0 flex-1 flex-col rounded-[16px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-5 shadow-[var(--tb-shadow-card)]"
    >
      {/* Segmented Top Tab Bar with Animated Pill Indicator */}
      <div
        ref={tablistRef}
        role="tablist"
        aria-label="Brief output views"
        className="relative flex items-center gap-1 overflow-x-auto rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface-muted)] p-1"
      >
        {tabIndicator && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-0 z-0 rounded-[7px] bg-[var(--tb-forest)] shadow-xs transition-[transform,width] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              width: `${tabIndicator.width}px`,
              transform: `translate3d(${tabIndicator.x}px, 0, 0)`,
            }}
          />
        )}

        {TABS.map(({ id, label, Icon }, index) => {
          const isSelected = activeTab === id;
          return (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`tab-${id}`}
              role="tab"
              type="button"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => {
                if (id === "requirements") {
                  onClearStatusFilter?.();
                }
                setActiveTab(id);
              }}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`relative z-10 flex flex-1 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[7px] px-2.5 py-2 text-[12.5px] font-medium whitespace-nowrap transition-colors duration-200 sm:px-3 sm:text-[13.5px] ${
                isSelected
                  ? `${tabIndicator ? "bg-transparent" : "bg-[var(--tb-forest)] shadow-xs"} text-white`
                  : "text-[var(--tb-ink)] hover:bg-[var(--tb-surface)]/55"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors duration-200 ${
                  isSelected ? "text-white" : "text-[var(--tb-ink-secondary)]"
                }`}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {isAnalyzing ? (
        <AnalysisSkeleton />
      ) : (
        <div>
          {/* Panel 1: Project Brief */}
          <div
            key={`panel-brief-${analysis.analysisId}-${activeTab === "brief"}`}
            role="tabpanel"
            aria-labelledby="tab-brief"
            hidden={activeTab !== "brief"}
            className="tb-panel-enter mt-5 flex flex-col"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-serif text-[23px] font-semibold leading-[1.2] tracking-[-0.015em] text-[var(--tb-ink)]">
                    Project Brief
                  </h2>
                  <span
                    title={analysis.fallbackDetail ? `${modeMeta.title}. Details: ${analysis.fallbackDetail}` : modeMeta.title}
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${modeMeta.badgeClass}`}
                  >
                    {modeMeta.label}
                  </span>
                </div>
                <p className="mt-1 text-[13px] text-[var(--tb-ink-secondary)]">
                  A structured and editable brief based on the client&apos;s request
                  {briefState?.version ? ` · Version v${briefState.version}` : ""}.
                </p>
                {analysis.fallbackReason ? (
                  <p
                    role="status"
                    className="mt-2 rounded-[8px] border border-[var(--tb-unclear-border)] bg-[var(--tb-unclear-bg)] px-2.5 py-1.5 text-[12px] text-[var(--tb-unclear-ink)]"
                  >
                    AI assist was unavailable ({FALLBACK_REASON_TEXT[analysis.fallbackReason] ?? "unknown reason"}). A rules-only analysis was used.
                    {analysis.fallbackDetail ? (
                      <span className="mt-0.5 block break-words text-[11px] opacity-80">
                        Details: {analysis.fallbackDetail}
                      </span>
                    ) : null}
                  </p>
                ) : null}
                {analysis.aiUsed ? (
                  <p className="mt-1 text-[12px] text-[var(--tb-ink-muted)]">
                    AI suggestions: {analysis.aiAccepted ?? 0} verified against the text, {analysis.aiRejected ?? 0} rejected. AI never confirms a requirement by itself.
                  </p>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleEditToggle}
                  className="tb-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border border-[var(--tb-border-strong)] bg-[var(--tb-surface-pure)] px-3.5 text-[13px] font-medium text-[var(--tb-ink)] hover:bg-[var(--tb-surface-muted)]"
                >
                  {isEditingBrief ? (
                    <>
                      <CheckIcon className="tb-icon-pop h-3.5 w-3.5 text-[var(--tb-forest)]" />
                      <span>Save</span>
                    </>
                  ) : (
                    <>
                      <PencilIcon className="h-3.5 w-3.5 text-[var(--tb-ink-secondary)]" />
                      <span>Edit</span>
                    </>
                  )}
                </button>

                <ExportMenu briefState={briefState} disabled={isEditingBrief} />

                <button
                  type="button"
                  onClick={handleCopyBrief}
                  className="tb-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] bg-[var(--tb-forest)] px-3.5 text-[13px] font-medium text-white hover:bg-[var(--tb-forest-hover)]"
                >
                  {copiedBrief ? (
                    <>
                      <CheckIcon className="tb-icon-pop h-3.5 w-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Project Overview Banner Card */}
            <div className="tb-card-interactive relative mt-4 flex items-start gap-3.5 overflow-hidden rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-subtle)] p-4">
              <div
                className="pointer-events-none absolute right-0 bottom-0 h-14 w-44 opacity-60"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 180 56"
                  fill="none"
                  preserveAspectRatio="none"
                  className="h-full w-full"
                >
                  <path
                    d="M20 56C56 46 84 52 118 38C144 27 164 16 180 8V56H20Z"
                    fill="var(--tb-wave-1)"
                    fillOpacity="0.65"
                  />
                  <path
                    d="M52 56C88 49 116 48 148 31C162 24 172 19 180 16V56H52Z"
                    fill="var(--tb-wave-2)"
                    fillOpacity="0.5"
                  />
                </svg>
              </div>

              <div className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--tb-forest-soft-border)] bg-[var(--tb-forest-soft)] text-[var(--tb-forest)]">
                <FileTextIcon className="h-5 w-5" />
              </div>

              <div className="relative z-10 min-w-0 flex-1">
                <h3 className="font-serif text-[16.5px] font-semibold leading-snug text-[var(--tb-ink)]">
                  Project Overview
                </h3>
                {isEditingBrief ? (
                  <textarea
                    value={draftBrief}
                    onChange={(event) => setDraftBrief(event.target.value)}
                    rows={7}
                    aria-label="Edit project overview"
                    className="mt-1.5 min-h-[180px] w-full resize-y rounded-[8px] border border-[var(--tb-forest)] bg-[var(--tb-surface-pure)] p-3 text-[13.5px] leading-[1.5] text-[var(--tb-ink)] focus:outline-none"
                  />
                ) : (
                  <p className="mt-1 whitespace-pre-wrap break-words text-[13.5px] leading-[1.52] text-[var(--tb-ink)]">
                    {analysis.projectBrief}
                  </p>
                )}
              </div>
            </div>

            {analysis.warnings?.length > 0 && (
              <div
                role="status"
                className="mt-3 rounded-[10px] border border-[var(--tb-unclear-border)] bg-[var(--tb-unclear-bg)] px-3.5 py-2 text-[12px] text-[var(--tb-unclear-ink)]"
              >
                {analysis.warnings.join(" ")}
              </div>
            )}

            {/* Requirement Details Accordions */}
            <div className="mt-5">
              <h3 className="mb-3 font-serif text-[18px] font-semibold text-[var(--tb-ink)]">
                Requirement Details
              </h3>

              <div className="space-y-2.5">
                <RequirementAccordionGroup
                  variant="confirmed"
                  title="Confirmed Requirements"
                  items={confirmedItems}
                  domain={analysis.domain}
                  isOpen={openAccordions.confirmed}
                  onToggle={(open) =>
                    setOpenAccordions((prev) => ({ ...prev, confirmed: open }))
                  }
                  barClass="bg-[var(--tb-confirmed-bar)]"
                  borderClass="border-[var(--tb-confirmed-border)]"
                  staggerIndex={0}
                />

                <RequirementAccordionGroup
                  variant="unclear"
                  title="Unclear Requirements"
                  items={unclearItems}
                  domain={analysis.domain}
                  isOpen={openAccordions.unclear}
                  onToggle={(open) =>
                    setOpenAccordions((prev) => ({ ...prev, unclear: open }))
                  }
                  barClass="bg-[var(--tb-unclear-bar)]"
                  borderClass="border-[var(--tb-unclear-border)]"
                  staggerIndex={1}
                />

                <RequirementAccordionGroup
                  variant="missing"
                  title="Missing Decisions"
                  items={missingItems}
                  domain={analysis.domain}
                  isOpen={openAccordions.missing}
                  onToggle={(open) =>
                    setOpenAccordions((prev) => ({ ...prev, missing: open }))
                  }
                  barClass="bg-[var(--tb-missing-bar)]"
                  borderClass="border-[var(--tb-missing-border)]"
                  staggerIndex={2}
                />

                {conflictingItems.length > 0 && (
                  <RequirementAccordionGroup
                    variant="conflicting"
                    title="Conflicting Requirements"
                    items={conflictingItems}
                    domain={analysis.domain}
                    isOpen={openAccordions.conflicting}
                    onToggle={(open) =>
                      setOpenAccordions((prev) => ({
                        ...prev,
                        conflicting: open,
                      }))
                    }
                    barClass="bg-[var(--tb-conflicting-bar)]"
                    borderClass="border-[var(--tb-conflicting-border)]"
                    staggerIndex={3}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Panel 2: Requirements */}
          <div
            key={`panel-req-${activeTab === "requirements"}`}
            role="tabpanel"
            aria-labelledby="tab-requirements"
            hidden={activeTab !== "requirements"}
            className="tb-panel-enter mt-5 space-y-5"
          >
            <div>
              <h2 className="font-serif text-[22px] font-semibold text-[var(--tb-ink)]">
                Requirements &amp; Evidence
              </h2>
              <p className="mt-1 text-[13px] text-[var(--tb-ink-secondary)]">
                Every requirement classification is backed by verified quotes from the client&apos;s messages.
              </p>
            </div>

            <RequirementList
              items={analysis.items}
              domain={analysis.domain}
              selectedStatus={selectedStatus}
              navigationKey={requirementNavigationKey}
              onSelectFilter={onSelectStatus}
              onClearFilter={onClearStatusFilter}
              onEvidenceSelect={onEvidenceSelect}
            />

            <OriginalText
              sourceSegments={analysis.sourceSegments}
              text={originalSource?.text || sourceText}
              sourceId={originalSource?.sourceId}
              items={analysis.items}
              domain={analysis.domain}
              activeEvidenceId={activeEvidenceId}
              navigationKey={evidenceNavigationKey}
            />
          </div>

          {/* Panel 3: Deliverables */}
          <div
            key={`panel-deliv-${activeTab === "deliverables"}`}
            role="tabpanel"
            aria-labelledby="tab-deliverables"
            hidden={activeTab !== "deliverables"}
            className="tb-panel-enter mt-5 space-y-5"
          >
            <div>
              <h2 className="font-serif text-[22px] font-semibold text-[var(--tb-ink)]">
                Deliverables Checklist
              </h2>
              <p className="mt-1 text-[13px] text-[var(--tb-ink-secondary)]">
                Confirmed deliverables are separated from open items that must be resolved before kickoff.
              </p>
            </div>

            <div className="space-y-4">
              <div className="rounded-[12px] border border-[var(--tb-confirmed-border)] bg-[var(--tb-confirmed-bg)]/45 p-4">
                <h3 className="font-serif text-[16px] font-semibold text-[var(--tb-confirmed-ink)]">
                  Agreed Deliverables ({deliverablesList.length})
                </h3>
                {deliverablesList.length === 0 ? (
                  <p className="mt-2 text-[13px] text-[var(--tb-ink-secondary)]">
                    No concrete deliverables have been confirmed yet.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2">
                    {deliverablesList.map((item, idx) => (
                      <li
                        key={item.itemId}
                        style={{ "--stagger-idx": idx }}
                        className="tb-stagger-item tb-card-interactive flex items-start gap-2.5 rounded-[8px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] px-3 py-2.5"
                      >
                        <input
                          id={item.itemId}
                          type="checkbox"
                          checked={Boolean(item.checked)}
                          onChange={() => onToggleChecklistItem?.(item.itemId)}
                          className="mt-0.5 h-4 w-4 cursor-pointer rounded accent-[var(--tb-forest)]"
                        />
                        <label
                          htmlFor={item.itemId}
                          className={`cursor-pointer text-[13px] leading-[1.45] transition-colors duration-200 ${
                            item.checked
                              ? "text-[var(--tb-ink-muted)] line-through"
                              : "text-[var(--tb-ink)]"
                          }`}
                        >
                          {item.text}
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-[12px] border border-[var(--tb-unclear-border)] bg-[var(--tb-unclear-bg)]/50 p-4">
                <h3 className="font-serif text-[16px] font-semibold text-[var(--tb-unclear-ink)]">
                  Resolve Before Start ({resolveBeforeStartList.length})
                </h3>
                {resolveBeforeStartList.length === 0 ? (
                  <p className="mt-2 text-[13px] text-[var(--tb-ink-secondary)]">
                    All high-priority ambiguities are resolved.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2">
                    {resolveBeforeStartList.map((item, idx) => (
                      <li
                        key={item.itemId}
                        style={{ "--stagger-idx": idx }}
                        className="tb-stagger-item tb-card-interactive flex items-start gap-2.5 rounded-[8px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] px-3 py-2.5"
                      >
                        <input
                          id={item.itemId}
                          type="checkbox"
                          checked={Boolean(item.checked)}
                          onChange={() => onToggleChecklistItem?.(item.itemId)}
                          className="mt-0.5 h-4 w-4 cursor-pointer rounded accent-[var(--tb-forest)]"
                        />
                        <label
                          htmlFor={item.itemId}
                          className={`cursor-pointer text-[13px] leading-[1.45] transition-colors duration-200 ${
                            item.checked
                              ? "text-[var(--tb-ink-muted)] line-through"
                              : "text-[var(--tb-ink)]"
                          }`}
                        >
                          {item.text}
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Panel 4: Questions */}
          <div
            key={`panel-q-${activeTab === "questions"}`}
            role="tabpanel"
            aria-labelledby="tab-questions"
            hidden={activeTab !== "questions"}
            className="tb-panel-enter mt-5 space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-[22px] font-semibold text-[var(--tb-ink)]">
                  Clarification Questions
                </h2>
                <p className="mt-1 text-[13px] text-[var(--tb-ink-secondary)]">
                  Send the {Math.min(FIRST_QUESTIONS, analysis.questions?.length ?? 0) || ""} most important questions first so the client is not overwhelmed. Re-analyse after they reply.
                </p>
              </div>

              <div className="flex flex-col items-stretch gap-2">
              <button
                type="button"
                onClick={handleCopyQuestions}
                disabled={!analysis.questions?.length}
                className="tb-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border border-[var(--tb-border-strong)] bg-[var(--tb-surface-pure)] px-3.5 text-[13px] font-medium text-[var(--tb-ink)] hover:bg-[var(--tb-surface-muted)] disabled:opacity-45"
              >
                {copiedQuestions ? (
                  <>
                    <CheckIcon className="tb-icon-pop h-3.5 w-3.5 text-[var(--tb-forest)]" />
                    <span>Copied Questions</span>
                  </>
                ) : (
                  <>
                    <CopyIcon className="h-3.5 w-3.5 text-[var(--tb-ink-secondary)]" />
                    <span>{showAllQuestions ? "Copy All Questions" : "Copy Top Questions"}</span>
                  </>
                )}
              </button>
              {onSendBrief ? (
                <button
                  type="button"
                  onClick={onSendBrief}
                  disabled={!analysis.questions?.length}
                  className="tb-btn-press inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] bg-[var(--tb-forest)] px-3.5 text-[13px] font-medium text-white hover:bg-[var(--tb-forest-hover)] disabled:opacity-45"
                >
                  Send brief
                </button>
              ) : null}
              </div>
            </div>

            {!analysis.questions?.length ? (
              <div className="empty-state tb-result-reveal">
                No clarification questions are required.
              </div>
            ) : (
              <div className="space-y-2.5">
                {analysis.questions
                  .slice(0, showAllQuestions ? undefined : FIRST_QUESTIONS)
                  .map((question, idx) => {
                  const def = getFieldDefinition(question.fieldId);
                  const isSelected = selectedQuestionId === question.questionId;
                  return (
                    <button
                      key={question.questionId}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedQuestionId(question.questionId)}
                      style={{ "--stagger-idx": idx }}
                      className={`tb-stagger-item tb-card-interactive w-full cursor-pointer rounded-[12px] border p-3.5 text-left ${
                        isSelected
                          ? "border-[var(--tb-forest)] bg-[var(--tb-forest-soft)]/45"
                          : "border-[var(--tb-border)] bg-[var(--tb-surface-pure)] hover:border-[var(--tb-border-strong)]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[var(--tb-ink-secondary)]">
                          {idx + 1}. {getFieldLabel(question.fieldId, analysis.domain)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${
                              PRIORITY_BADGES[question.priority] ??
                              PRIORITY_BADGES.low
                            }`}
                          >
                            {question.priority} priority
                          </span>
                          <span className="rounded-full border border-[var(--tb-border)] bg-[var(--tb-surface-subtle)] px-2 py-0.5 text-[11px] text-[var(--tb-ink-muted)]">
                            {question.unresolvedStatus}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 text-[13.5px] font-medium text-[var(--tb-ink)]">
                        {question.text}
                      </p>
                    </button>
                  );
                })}
                {analysis.questions.length > FIRST_QUESTIONS ? (
                  <button
                    type="button"
                    aria-expanded={showAllQuestions}
                    onClick={() => setShowAllQuestions((value) => !value)}
                    className="tb-btn-press w-full cursor-pointer rounded-[10px] border border-dashed border-[var(--tb-border-strong)] px-3 py-2 text-[13px] font-medium text-[var(--tb-ink-secondary)] hover:bg-[var(--tb-surface-muted)]"
                  >
                    {showAllQuestions
                      ? "Show only the top questions"
                      : `Show ${analysis.questions.length - FIRST_QUESTIONS} more question(s) for later`}
                  </button>
                ) : null}
              </div>
            )}

          </div>
        </div>
      )}
    </section>
  );
}
