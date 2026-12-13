"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon } from "./Icons.jsx";

const FORMATS = [
  { id: "pdf", label: "PDF document", ext: "pdf" },
  { id: "docx", label: "Word document", ext: "docx" },
  { id: "md", label: "Markdown file", ext: "md" },
];

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function fetchFont(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Font could not be loaded.");
  return response.arrayBuffer();
}

async function buildFile(formatId, briefState) {
  const [{ buildExportModel }, { exportFileName }] = await Promise.all([
    import("../shared/export/model.js"),
    import("../shared/export/filename.js"),
  ]);
  const model = buildExportModel(briefState);
  const format = FORMATS.find((item) => item.id === formatId);
  const fileName = exportFileName(model.project, model.date, format.ext);

  if (formatId === "md") {
    const { exportToMarkdown } = await import("../shared/export/markdown.js");
    const text = exportToMarkdown(model);
    return { blob: new Blob([text], { type: "text/markdown;charset=utf-8" }), fileName };
  }

  if (formatId === "docx") {
    const [{ exportToDocx }, { Packer }] = await Promise.all([
      import("../shared/export/docx.js"),
      import("docx"),
    ]);
    const blob = await Packer.toBlob(exportToDocx(model));
    return { blob, fileName };
  }

  const [{ exportToPdf }, regular, bold] = await Promise.all([
    import("../shared/export/pdf.js"),
    fetchFont("/fonts/NotoSans-Regular.ttf"),
    fetchFont("/fonts/NotoSans-Bold.ttf"),
  ]);
  const bytes = await exportToPdf(model, { regular, bold });
  return { blob: new Blob([bytes], { type: "application/pdf" }), fileName };
}

export default function ExportMenu({ briefState, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [busyFormat, setBusyFormat] = useState(null);
  const [message, setMessage] = useState("");
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);

  const canExport = Boolean(briefState?.currentAnalysis) && !disabled;
  const busy = busyFormat !== null;

  useEffect(() => {
    if (!open) return undefined;
    function handlePointer(event) {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKey(event) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  async function handleExport(formatId) {
    setOpen(false);
    setMessage("");
    setBusyFormat(formatId);
    try {
      const { blob, fileName } = await buildFile(formatId, briefState);
      downloadBlob(blob, fileName);
      setMessage(`Downloaded ${fileName}`);
    } catch {
      setMessage("Export failed. Please try again.");
    } finally {
      setBusyFormat(null);
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={!canExport || busy}
        onClick={() => setOpen((value) => !value)}
        className="tb-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border border-[var(--tb-border-strong)] bg-[var(--tb-surface-pure)] px-3.5 text-[13px] font-medium text-[var(--tb-ink)] hover:bg-[var(--tb-surface-muted)] disabled:cursor-not-allowed disabled:opacity-55"
      >
        <span>{busy ? "Exporting..." : "Export"}</span>
        <ChevronDownIcon className="h-3.5 w-3.5 text-[var(--tb-ink-secondary)]" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Export format"
          className="absolute right-0 z-30 mt-1.5 w-48 overflow-hidden rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] py-1 shadow-[var(--tb-shadow-card)]"
        >
          {FORMATS.map((format) => (
            <button
              key={format.id}
              type="button"
              role="menuitem"
              onClick={() => handleExport(format.id)}
              className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-[13px] text-[var(--tb-ink)] hover:bg-[var(--tb-surface-muted)] focus:bg-[var(--tb-surface-muted)] focus:outline-none"
            >
              <span>{format.label}</span>
              <span className="text-[11px] uppercase text-[var(--tb-ink-muted)]">.{format.ext}</span>
            </button>
          ))}
        </div>
      ) : null}

      <span role="status" aria-live="polite" className="sr-only">
        {message}
      </span>
      {message && message.startsWith("Export failed") ? (
        <p className="absolute right-0 mt-1.5 w-56 rounded-[8px] border border-[var(--tb-missing-border)] bg-[var(--tb-missing-bg)] px-2.5 py-1.5 text-[12px] text-[var(--tb-missing-ink)]">
          {message}
        </p>
      ) : null}
    </div>
  );
}
