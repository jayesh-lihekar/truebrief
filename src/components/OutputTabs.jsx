const TABS = ["Brief", "Requirements", "Deliverables", "Questions"];

export default function OutputTabs({ activeTab, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Analysis outputs">
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={activeTab === tab}
          onClick={() => onChange(tab)}
          className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition ${
            activeTab === tab
              ? "border-slate-950 text-slate-950"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}