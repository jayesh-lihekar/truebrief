"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowsExchangeIcon,
  CheckCircleOutlineIcon,
  HelpCircleIcon,
  MinusCircleOutlineIcon,
} from "./Icons.jsx";

const SUMMARY_CARDS = [
  {
    key: "confirmed",
    label: "Confirmed",
    caption: "Clearly specified",
    Icon: CheckCircleOutlineIcon,
    bgClass: "bg-[var(--tb-confirmed-bg)]",
    borderClass: "border-[var(--tb-confirmed-border)]",
    inkClass: "text-[var(--tb-confirmed-ink)]",
  },
  {
    key: "unclear",
    label: "Unclear",
    caption: "Needs clarification",
    Icon: HelpCircleIcon,
    bgClass: "bg-[var(--tb-unclear-bg)]",
    borderClass: "border-[var(--tb-unclear-border)]",
    inkClass: "text-[var(--tb-unclear-ink)]",
  },
  {
    key: "missing",
    label: "Missing",
    caption: "Not mentioned",
    Icon: MinusCircleOutlineIcon,
    bgClass: "bg-[var(--tb-missing-bg)]",
    borderClass: "border-[var(--tb-missing-border)]",
    inkClass: "text-[var(--tb-missing-ink)]",
  },
  {
    key: "conflicting",
    label: "Conflicting",
    caption: "Inconsistent information",
    Icon: ArrowsExchangeIcon,
    bgClass: "bg-[var(--tb-conflicting-bg)]",
    borderClass: "border-[var(--tb-conflicting-border)]",
    inkClass: "text-[var(--tb-conflicting-ink)]",
  },
];

function useCountUp(targetValue, analysisId) {
  const [displayValue, setDisplayValue] = useState(targetValue);
  const currentRef = useRef(targetValue);
  const previousAnalysisRef = useRef(analysisId);

  useEffect(() => {
    const startFrom =
      previousAnalysisRef.current !== analysisId ? 0 : currentRef.current;
    previousAnalysisRef.current = analysisId;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    let frameId = 0;
    const duration = reducedMotion || startFrom === targetValue ? 0 : 460;
    const startTime = performance.now();

    function step(now) {
      if (duration === 0) {
        currentRef.current = targetValue;
        setDisplayValue(targetValue);
        return;
      }

      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startFrom + (targetValue - startFrom) * eased);

      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = targetValue;
        setDisplayValue(targetValue);
      }
    }

    frameId = window.requestAnimationFrame(step);
    return () => {
      if (frameId) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [targetValue, analysisId]);

  return displayValue;
}

function SummaryCard({
  label,
  caption,
  Icon,
  bgClass,
  borderClass,
  inkClass,
  targetCount,
  analysisId,
  index,
  active = false,
  onClick,
}) {
  const animatedCount = useCountUp(targetCount, analysisId);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${label}: ${targetCount}. ${caption}. Show matching requirements.`}
      style={{ "--stagger-idx": index }}
      className={`tb-stagger-item tb-card-interactive tb-btn-press group flex cursor-pointer flex-col justify-between rounded-[12px] border px-3.5 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tb-forest)] ${bgClass} ${borderClass} ${
        active ? "ring-2 ring-[var(--tb-forest)]/45" : ""
      }`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className={`flex items-center gap-1.5 ${inkClass}`}>
          <Icon className="h-[16px] w-[16px] shrink-0 transition-transform duration-200 group-hover:scale-110" />
          <span className="font-serif text-[14.5px] font-semibold leading-none">
            {label}
          </span>
        </span>
        <span
          className={`font-serif text-[23px] font-bold leading-none tabular-nums transition-colors duration-200 ${inkClass}`}
        >
          {animatedCount}
        </span>
      </div>
      <span className="mt-2.5 text-[12px] leading-tight text-[var(--tb-ink-secondary)]">
        {caption}
      </span>
    </button>
  );
}

export default function ResultsSummary({
  counts,
  data,
  analysisId = "default",
  selectedStatus = null,
  onSelectCategory,
  onSelectStatus,
}) {
  const safeCounts = counts ?? data?.counts ?? {
    confirmed: 0,
    unclear: 0,
    missing: 0,
    conflicting: 0,
  };
  const resolvedAnalysisId = data?.analysisId || analysisId;
  const selectHandler = onSelectStatus || onSelectCategory;

  return (
    <section
      aria-label="Requirement status counts"
      className="grid grid-cols-2 gap-3 sm:grid-cols-4"
    >
      {SUMMARY_CARDS.map(
        ({ key, label, caption, Icon, bgClass, borderClass, inkClass }, index) => (
          <SummaryCard
            key={key}
            label={label}
            caption={caption}
            Icon={Icon}
            bgClass={bgClass}
            borderClass={borderClass}
            inkClass={inkClass}
            targetCount={safeCounts[key] ?? 0}
            analysisId={resolvedAnalysisId}
            index={index}
            active={selectedStatus === key}
            onClick={() => selectHandler?.(key)}
          />
        )
      )}
    </section>
  );
}
