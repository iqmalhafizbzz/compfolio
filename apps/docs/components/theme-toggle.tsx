"use client";

import * as React from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DEFAULT_OVERRIDES, STORAGE_KEY, THEME_EVENT, parseSaved, type Overrides } from "../lib/make-it-yours";

const THEMES: { value: Overrides["theme"]; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/**
 * Top-bar theme control. Theme stays in `Overrides`: this announces the choice on `THEME_EVENT` and the
 * MakeItYours component (always mounted) applies and saves it with the rest of the overrides.
 */
export function ThemeToggle() {
  const [theme, setTheme] = React.useState<Overrides["theme"]>(DEFAULT_OVERRIDES.theme);

  // Restore after hydration so the first render matches the server's.
  React.useEffect(() => {
    try {
      setTheme((parseSaved(localStorage.getItem(STORAGE_KEY)) ?? DEFAULT_OVERRIDES).theme);
    } catch {
      /* storage unavailable: stay on the default */
    }
    const onTheme = (e: Event) => setTheme((e as CustomEvent<Overrides["theme"]>).detail);
    window.addEventListener(THEME_EVENT, onTheme);
    return () => window.removeEventListener(THEME_EVENT, onTheme);
  }, []);

  return (
    <ToggleGroup
      variant="outline"
      size="sm"
      aria-label="Theme"
      value={[theme]}
      onValueChange={(v) => {
        if (!v[0]) return;
        const next = v[0] as Overrides["theme"];
        setTheme(next);
        window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }));
      }}
    >
      {THEMES.map((t) => (
        <ToggleGroupItem key={t.value} value={t.value} data-theme-option={t.value}>
          {t.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
