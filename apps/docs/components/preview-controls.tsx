"use client";

import * as React from "react";

type Theme = "light" | "dark" | "system";
const THEMES: Theme[] = ["light", "dark", "system"];
const KEY = "compfolio-theme";

function apply(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function PreviewControls() {
  const [theme, setTheme] = React.useState<Theme>("system");

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (THEMES.includes(saved as Theme)) setTheme(saved as Theme);
    } catch {
      /* storage unavailable: stay on system */
    }
  }, []);

  React.useEffect(() => {
    apply(theme);
    if (theme !== "system") return;
    const query = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [theme]);

  function choose(next: Theme) {
    setTheme(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="flex items-center gap-4 text-xs">
      <div role="group" aria-label="Theme" className="flex items-center gap-1">
        {THEMES.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={theme === t}
            data-theme-option={t}
            onClick={() => choose(t)}
            className="rounded px-2 py-1 capitalize aria-pressed:font-medium aria-pressed:underline"
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
