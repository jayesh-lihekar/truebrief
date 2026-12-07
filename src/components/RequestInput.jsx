export default function RequestInput({
  value,
  onChange,
  onSubmit,
  isLoading = false,
  error = "",
  maxChars = 3000,
}) {
  const remaining = maxChars - value.length;

  return (
    <section className="panel p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">NEW ANALYSIS</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">Paste the client request</h2>
          <p className="mt-1 text-sm text-slate-500">Use the original message, brief, or project discussion.</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">Rules-based analysis</span>
      </div>

      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value.slice(0, maxChars))}
        maxLength={maxChars}
        rows={8}
        placeholder="Paste the client's exact message here..."
        className="w-full resize-y rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
        aria-label="Client request text"
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <span className={`text-xs ${remaining < 100 ? "text-amber-700" : "text-slate-400"}`}>
          {value.length.toLocaleString()} / {maxChars.toLocaleString()} characters
        </span>
        <button
          type="button"
          onClick={onSubmit}
          disabled={isLoading || !value.trim()}
          className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isLoading ? "Analyzing..." : "Analyze request"}
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}
    </section>
  );
}