"use client";

import ResultsSummary from "./ResultsSummary.jsx";

export default function AnalysisOverview({
  counts,
  analysisId = "initial",
  selectedStatus = null,
  onSelectStatus,
}) {
  return (
    <section
      aria-labelledby="analysis-overview-heading"
      className="w-full rounded-[16px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-5 shadow-[var(--tb-shadow-card)]"
    >
      <div className="mb-3">
        <h2
          id="analysis-overview-heading"
          className="font-serif text-[20px] font-semibold leading-[1.2] text-[var(--tb-ink)]"
        >
          Analysis Overview
        </h2>
        <p className="mt-1 text-[12.5px] text-[var(--tb-ink-secondary)]">
          Requirement status summary updates when a client request is analyzed.
        </p>
      </div>
      <ResultsSummary
        counts={counts}
        analysisId={analysisId}
        selectedStatus={selectedStatus}
        onSelectStatus={onSelectStatus}
      />
    </section>
  );
}
