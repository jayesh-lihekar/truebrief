"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "truebrief-theme";

export default function ThemeToggle() {
  const [theme, setTheme] = useState("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      let initialTheme = "light";

      try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved === "dark" || saved === "light") {
          initialTheme = saved;
        } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
          initialTheme = "dark";
        }
      } catch {
        // Use light theme when browser storage is unavailable.
      }

      document.documentElement.dataset.theme = initialTheme;
      setTheme(initialTheme);
      setReady(true);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, []);

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";

    document.documentElement.dataset.theme = nextTheme;
    setTheme(nextTheme);

    try {
      localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {
      console.warn("Theme preference could not be saved.");
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      disabled={!ready}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      aria-pressed={theme === "dark"}
      title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
    >
      {theme === "dark" ? "☀ Light" : "☾ Dark"}
    </button>
  );
}