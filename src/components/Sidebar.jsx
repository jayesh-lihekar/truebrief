"use client";

import { useEffect, useRef, useState } from "react";
import {
  BoltIcon,
  BookOpenIcon,
  LayersIcon,
  PlaySquareIcon,
  SparklesIcon,
} from "./Icons.jsx";

const NAV_ITEMS = [
  { id: "analyze", label: "Analyze", Icon: SparklesIcon },
  { id: "briefs", label: "Briefs", Icon: LayersIcon },
  { id: "client-replies", label: "Client Reply Tracking", Icon: LayersIcon },
  { id: "examples", label: "Examples", Icon: BookOpenIcon },
  { id: "learn", label: "Learn", Icon: PlaySquareIcon },
];

export default function Sidebar({ activeSection, onSelectSection, savedCount = 0 }) {
  const navRef = useRef(null);
  const itemRefs = useRef({});
  const [pillStyle, setPillStyle] = useState(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    function measurePill() {
      const container = navRef.current;
      const activeEl = itemRefs.current[activeSection];
      if (!container || !activeEl) return;

      setPillStyle({
        x: activeEl.offsetLeft,
        y: activeEl.offsetTop,
        width: activeEl.offsetWidth,
        height: activeEl.offsetHeight,
      });
    }

    measurePill();
    window.addEventListener("resize", measurePill);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measurePill)
        : null;
    if (observer && navRef.current) {
      observer.observe(navRef.current);
    }

    return () => {
      window.removeEventListener("resize", measurePill);
      observer?.disconnect();
    };
  }, [activeSection, savedCount, isCollapsed]);

  return (
    <aside
      className={`flex w-full shrink-0 flex-col gap-3 transition-[width] duration-300 ease-out lg:justify-between ${isCollapsed ? "lg:w-[58px]" : "lg:w-[162px]"}`}
      data-sidebar-collapsed={isCollapsed}
    >
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setIsCollapsed((value) => !value)}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!isCollapsed}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="tb-btn-press hidden h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-[var(--tb-border)] bg-[var(--tb-surface)] text-[var(--tb-ink-secondary)] transition-colors hover:bg-[var(--tb-surface-muted)] lg:flex"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          >
            {isCollapsed ? (
              <path d="M9 5l7 7-7 7M4 5v14" />
            ) : (
              <path d="M15 5l-7 7 7 7M20 5v14" />
            )}
          </svg>
          {!isCollapsed && (
            <span className="text-[12px] font-medium">Collapse sidebar</span>
          )}
        </button>

      {/* On small screens the tab row scrolls sideways; the fade on the
          right edge shows there is more. Desktop is unchanged. */}
      <div className="relative">
      <nav
        ref={navRef}
        aria-label="Primary navigation"
        className="relative flex flex-row gap-1.5 overflow-x-auto pr-8 lg:flex-col lg:gap-1 lg:pr-0"
      >
        {pillStyle && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 z-0 rounded-[8px] bg-[var(--tb-forest)] shadow-xs transition-[transform,width,height] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              width: `${pillStyle.width}px`,
              height: `${pillStyle.height}px`,
              transform: `translate3d(${pillStyle.x}px, ${pillStyle.y}px, 0)`,
            }}
          />
        )}

        {NAV_ITEMS.map(({ id, label, Icon }, index) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              ref={(el) => {
                itemRefs.current[id] = el;
              }}
              type="button"
              onClick={() => onSelectSection(id)}
              aria-current={isActive ? "page" : undefined}
              aria-label={isCollapsed ? label : undefined}
              title={isCollapsed ? label : undefined}
              style={{ "--stagger-idx": index }}
              className={`tb-enter-sidebar-item tb-btn-press relative z-10 flex shrink-0 cursor-pointer items-center justify-between rounded-[8px] lg:w-full px-3 py-2.5 text-[13.5px] font-medium transition-colors duration-200 ${
                isActive
                  ? `${pillStyle ? "bg-transparent" : "bg-[var(--tb-forest)] shadow-xs"} text-white`
                  : "text-[var(--tb-ink)] hover:bg-[var(--tb-surface-muted)]/80"
              } ${isCollapsed ? "lg:justify-center lg:px-0" : ""}`}
            >
              <span className={`flex min-w-0 items-center gap-2.5 ${isCollapsed ? "lg:justify-center" : ""}`}>
                <Icon
                  className={`h-[16px] w-[16px] shrink-0 transition-colors duration-200 ${
                    isActive ? "text-white" : "text-[var(--tb-ink-secondary)]"
                  }`}
                />
                <span className={isCollapsed ? "lg:hidden" : ""}>{label}</span>
              </span>
              {id === "briefs" && savedCount > 0 && (
                <span
                  className={`ml-2 rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums transition-colors duration-200 ${isCollapsed ? "lg:hidden" : ""} ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-[var(--tb-surface-muted)] text-[var(--tb-ink-secondary)]"
                  }`}
                >
                  {savedCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-10 bg-linear-to-l from-[var(--tb-canvas)] to-transparent lg:hidden"
        />
      </div>
      </div>

      <div className={`tb-enter-promo tb-card-interactive group relative hidden overflow-hidden rounded-[12px] border border-[var(--tb-forest-soft-border)] bg-[var(--tb-forest-soft)] p-3.5 lg:block ${isCollapsed ? "lg:hidden" : ""}`}>
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-11 opacity-75 transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 180 48"
            fill="none"
            preserveAspectRatio="none"
            className="h-full w-full"
          >
            <path
              d="M0 34C32 24 62 39 98 30C128 22 152 10 180 18V48H0V34Z"
              fill="var(--tb-wave-1)"
              fillOpacity="0.65"
            />
            <path
              d="M0 40C42 29 76 42 118 33C144 27 162 20 180 26V48H0V40Z"
              fill="var(--tb-wave-2)"
              fillOpacity="0.55"
            />
          </svg>
        </div>

        <div className="relative z-10">
          <BoltIcon className="mb-2 h-4 w-4 text-[var(--tb-bolt-ink)] transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none" />
          <p className="text-[12.5px] font-semibold leading-[1.35] text-[var(--tb-ink)]">
            Turn unclear requests into structured, actionable briefs.
          </p>
        </div>
      </div>
    </aside>
  );
}
