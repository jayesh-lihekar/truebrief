"use client";

import { useCallback, useEffect, useState } from "react";

function removeBootIntroSheet() {
  try {
    const bootSheet = window.__tbBootIntroSheet;
    if (bootSheet && "adoptedStyleSheets" in document) {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
        (sheet) => sheet !== bootSheet
      );
      window.__tbBootIntroSheet = null;
    }
  } catch {
    // Ignore CSSStyleSheet cleanup errors
  }
}

export default function IntroOverlay({ onIntroActiveChange }) {
  // Initial render is always inactive so SSR and initial client HTML match 100%.
  const [phase, setPhase] = useState("idle");

  const finishIntro = useCallback(() => {
    setPhase("idle");
    removeBootIntroSheet();
    onIntroActiveChange?.(false);
  }, [onIntroActiveChange]);

  const startExit = useCallback(() => {
    setPhase((prev) => (prev === "playing" ? "leaving" : prev));
    window.setTimeout(() => {
      finishIntro();
    }, 240);
  }, [finishIntro]);

  useEffect(() => {
    let cancelled = false;
    let leaveTimer = 0;
    let doneTimer = 0;

    const frameId = window.requestAnimationFrame(() => {
      if (cancelled) return;

      let shouldPlay = false;
      try {
        const reduced =
          window.matchMedia &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const seen = window.sessionStorage.getItem("truebrief.intro_seen") === "1";
        shouldPlay = !reduced && !seen;
      } catch {
        shouldPlay = false;
      }

      if (!shouldPlay) {
        removeBootIntroSheet();
        onIntroActiveChange?.(false);
        return;
      }

      try {
        window.sessionStorage.setItem("truebrief.intro_seen", "1");
      } catch {
        // Ignore restricted sessionStorage
      }

      onIntroActiveChange?.(true);
      setPhase("playing");

      // Overlay now covers the viewport at z-50, so remove the pre-paint hide sheet.
      window.requestAnimationFrame(() => {
        removeBootIntroSheet();
      });

      leaveTimer = window.setTimeout(() => {
        if (!cancelled) {
          setPhase("leaving");
        }
      }, 820);

      doneTimer = window.setTimeout(() => {
        if (!cancelled) {
          finishIntro();
        }
      }, 1140);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frameId);
      if (leaveTimer) window.clearTimeout(leaveTimer);
      if (doneTimer) window.clearTimeout(doneTimer);
    };
  }, [finishIntro, onIntroActiveChange]);

  useEffect(() => {
    if (phase === "idle") return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
        startExit();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [phase, startExit]);

  if (phase === "idle") {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="Loading TrueBrief"
      onClick={startExit}
      className={`tb-intro-backdrop fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-[var(--tb-canvas)] px-6 ${
        phase === "leaving" ? "tb-intro-leaving" : ""
      }`}
    >
      {/* Subtle warm radial sage glow */}
      <div
        aria-hidden="true"
        className="tb-intro-glow pointer-events-none absolute h-[340px] w-[340px] rounded-full opacity-60"
        style={{
          background:
            "radial-gradient(circle, rgba(30, 77, 59, 0.11) 0%, rgba(30, 77, 59, 0.03) 48%, transparent 72%)",
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center select-none">
        <div className="flex items-center gap-3.5">
          {/* Animated Geometric TrueBrief Emblem */}
          <svg
            viewBox="0 0 28 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-10 w-10"
            aria-hidden="true"
          >
            <rect
              x="4"
              y="4"
              width="20"
              height="5"
              rx="1.8"
              fill="#1E4D3B"
              className="tb-intro-bar-1"
            />
            <rect
              x="4"
              y="11.5"
              width="13.5"
              height="5"
              rx="1.8"
              fill="#1E4D3B"
              className="tb-intro-bar-2"
            />
            <rect
              x="10.5"
              y="9"
              width="5"
              height="15"
              rx="1.5"
              fill="#1E4D3B"
              className="tb-intro-bar-3"
            />
            <rect
              x="10.5"
              y="19"
              width="11"
              height="5"
              rx="1.8"
              fill="#2B674F"
              className="tb-intro-bar-4"
            />
          </svg>

          <span className="tb-intro-wordmark font-serif text-[34px] font-bold leading-none tracking-[-0.025em] text-[var(--tb-ink)]">
            TrueBrief
          </span>
        </div>

        <div
          aria-hidden="true"
          className="tb-intro-rule mt-3.5 h-[1.5px] w-28 rounded-full bg-[var(--tb-forest)]/35"
        />

        <p className="tb-intro-tagline mt-3 text-[13.5px] font-normal tracking-[0.01em] text-[var(--tb-ink-secondary)]">
          From Vague Requests to Clear Project Briefs.
        </p>
      </div>
    </div>
  );
}
