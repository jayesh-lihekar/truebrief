function SummaryCard({
  label,
  value,
  detail,
  tone = "text-slate-950",
  active = false,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${label}: ${value}. ${detail}. Show matching requirements.`}
      className={`panel w-full p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:p-5 ${
        active ? "ring-2 ring-slate-300" : ""
      }`}
    >
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-2 text-3xl font-semibold tracking-tight ${tone}`}>{value}</p>
      <p className="mt-1 text-xs text-slate-400">{detail}</p>
    </button>
  );
}

export default function ResultsSummary({
  data,
  sourceText = "",
  onSelectStatus,
  selectedStatus = null,
}) {
  const counts = data?.counts || {};

  return (
    <section aria-label="Requirement status counts" className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          label="Confirmed"
          value={counts.confirmed ?? 0}
          detail="Verified requirements"
          tone="text-emerald-700"
          active={selectedStatus === "confirmed"}
          onClick={() => onSelectStatus?.("confirmed")}
        />

        <SummaryCard
          label="Unclear"
          value={counts.unclear ?? 0}
          detail="Need clarification"
          tone="text-amber-700"
          active={selectedStatus === "unclear"}
          onClick={() => onSelectStatus?.("unclear")}
        />

        <SummaryCard
          label="Missing"
          value={counts.missing ?? 0}
          detail="Not found in request"
          tone="text-slate-700"
          active={selectedStatus === "missing"}
          onClick={() => onSelectStatus?.("missing")}
        />

        <SummaryCard
          label="Conflicting"
          value={counts.conflicting ?? 0}
          detail="Values need resolution"
          tone="text-rose-700"
          active={selectedStatus === "conflicting"}
          onClick={() => onSelectStatus?.("conflicting")}
        />
      </div>

      <p className="text-right text-xs text-slate-400">
        {sourceText.length.toLocaleString()} characters analyzed {"\u00B7"} {counts.total ?? 0} requirement fields
      </p>
    </section>
  );
}