"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookmarkIcon,
  BrandLogoMark,
  CheckIcon,
  ChevronDownIcon,
  MoonIcon,
  SunIcon,
  UserBadgeIcon,
} from "./Icons.jsx";

export default function TopBar({
  theme,
  onToggleTheme,
  onSaveBrief,
  onNewBrief,
  isAnalyzing = false,
  savedNotice,
  briefVersion = 1,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;

    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  return (
    <header className="tb-enter-topbar w-full border-b border-[var(--tb-border)] bg-[var(--tb-header)]">
      <div className="mx-auto flex h-[58px] max-w-[1440px] items-center justify-between gap-4 px-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="group flex shrink-0 items-center gap-2.5">
            <BrandLogoMark className="h-[26px] w-[26px] transition-transform duration-200 ease-out group-hover:scale-[1.04]" />
            <span className="font-serif text-[21px] font-bold leading-none tracking-[-0.02em] text-[var(--tb-ink)]">
              TrueBrief
            </span>
          </div>

          <span
            className="hidden h-4 w-px bg-[var(--tb-border-strong)] sm:inline-block"
            aria-hidden="true"
          />

          <p className="hidden truncate text-[13px] font-normal text-[var(--tb-ink-secondary)] sm:block">
            From Vague Requests to Clear Project Briefs.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onNewBrief}
            disabled={isAnalyzing}
            aria-label="Start a new brief"
            title="Start a new brief"
            className="tb-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--tb-border-strong)] bg-[var(--tb-surface)] px-3 text-[12.5px] font-semibold text-[var(--tb-ink)] transition-colors hover:bg-[var(--tb-surface-muted)] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3.5 sm:text-[13px]"
          >
            <span aria-hidden="true" className="text-[16px] leading-none">+</span>
            <span className="hidden sm:inline">New Brief</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            title={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            className="tb-btn-press flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface)] text-[var(--tb-ink-secondary)] hover:border-[var(--tb-border-strong)] hover:bg-[var(--tb-surface-muted)] hover:text-[var(--tb-ink)]"
          >
            <span key={theme} className="tb-icon-pop inline-flex">
              {theme === "dark" ? <MoonIcon /> : <SunIcon />}
            </span>
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="tb-btn-press flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface)] px-3 text-[13px] font-medium text-[var(--tb-ink)] hover:border-[var(--tb-border-strong)] hover:bg-[var(--tb-surface-muted)]"
            >
              <UserBadgeIcon className="h-4 w-4 text-[var(--tb-ink-secondary)]" />
              <span>syncVerse</span>
              <ChevronDownIcon
                className={`h-3.5 w-3.5 text-[var(--tb-ink-secondary)] transition-transform duration-200 ${
                  menuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="tb-menu-enter absolute right-0 z-30 mt-2 w-60 rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-2 shadow-lg"
              >
                <div className="border-b border-[var(--tb-border)] px-2.5 py-2">
                  <p className="text-[12.5px] font-semibold text-[var(--tb-ink)]">
                    syncVerse Workspace
                  </p>
                  <p className="text-[11.5px] text-[var(--tb-ink-muted)]">
                    Brief Version v{briefVersion} &middot; Local-first
                  </p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSaveBrief?.();
                    setMenuOpen(false);
                  }}
                  className="tb-btn-press mt-1 flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[13px] font-medium text-[var(--tb-ink)] hover:bg-[var(--tb-surface-muted)]"
                >
                  {savedNotice ? (
                    <CheckIcon className="tb-icon-pop h-4 w-4 text-[var(--tb-confirmed-dot)]" />
                  ) : (
                    <BookmarkIcon className="h-4 w-4 text-[var(--tb-forest)]" />
                  )}
                  <span>{savedNotice ? "Saved to Briefs" : "Save Current Brief"}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
