"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useSizeContext } from "@/lib/size-context";
import {
  DEFAULT_OVERRIDES,
  DEFAULT_RADIUS,
  RADIUS_OPTIONS,
  STORAGE_KEY,
  overridesToCss,
  overridesToCssVars,
  type Overrides,
} from "../lib/make-it-yours";
import { CopyButton } from "./copy-button";
import { RightPanelPortal } from "./right-panel";

const THEMES: Overrides["theme"][] = ["light", "dark", "system"];
const SIZES: Overrides["size"][] = ["default", "compact"];
const DEFAULT_BRAND = "#6B97FF";
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function applyTheme(theme: Overrides["theme"]) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

function load(): Overrides {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Overrides> | null;
    if (!saved) return DEFAULT_OVERRIDES;
    return {
      theme: THEMES.includes(saved.theme as Overrides["theme"]) ? saved.theme! : "system",
      brand: typeof saved.brand === "string" && HEX.test(saved.brand) ? saved.brand : null,
      radius: typeof saved.radius === "string" ? saved.radius : null,
      size: SIZES.includes(saved.size as Overrides["size"]) ? saved.size! : "default",
    };
  } catch {
    return DEFAULT_OVERRIDES;
  }
}

/** Header-less panel section: theme, brand, radius and size, applied to <html> and remembered across pages and reloads. */
export function MakeItYours() {
  const [o, setO] = React.useState<Overrides>(DEFAULT_OVERRIDES);
  const [hex, setHex] = React.useState(DEFAULT_BRAND);
  const [ready, setReady] = React.useState(false);
  const { setSize } = useSizeContext();
  const applied = React.useRef<string[]>([]);

  // Restore after hydration (state must start at the defaults to match the server render). Theme and CSS variables were
  // already applied by the inline script in layout.tsx; this only syncs the controls and the size provider.
  React.useEffect(() => {
    const saved = load();
    setO(saved);
    setHex(saved.brand ?? DEFAULT_BRAND);
    setSize(saved.size);
    setReady(true);
  }, [setSize]);

  React.useEffect(() => {
    if (!ready) return;
    applyTheme(o.theme);
    if (o.theme !== "system") return;
    const query = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [o.theme, ready]);

  React.useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    const vars = overridesToCssVars(o);
    for (const name of applied.current) if (!(name in vars)) root.style.removeProperty(name);
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    applied.current = Object.keys(vars);
    try {
      if (JSON.stringify(o) === JSON.stringify(DEFAULT_OVERRIDES)) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...o, vars }));
    } catch {
      /* storage unavailable: overrides last for this page view only */
    }
  }, [o, ready]);

  function update(patch: Partial<Overrides>) {
    setO((prev) => ({ ...prev, ...patch }));
    if (patch.size) setSize(patch.size);
  }

  function commitBrand(value: string) {
    if (HEX.test(value)) {
      const full = value.length === 4 ? `#${[...value.slice(1)].map((c) => c + c).join("")}` : value;
      setHex(full);
      update({ brand: full.toLowerCase() === DEFAULT_BRAND.toLowerCase() ? null : full });
    } else {
      setHex(o.brand ?? DEFAULT_BRAND);
    }
  }

  function reset() {
    setO(DEFAULT_OVERRIDES);
    setHex(DEFAULT_BRAND);
    setSize("default");
  }

  const css = overridesToCss(o);

  return (
    <RightPanelPortal slot="top">
      <section data-make-it-yours aria-label="Make it yours" className="flex flex-col gap-4">
        <h2 className="text-sm font-medium">Make it yours</h2>

        <div className="flex flex-col gap-2">
          <Label>Theme</Label>
          <ToggleGroup
            variant="outline"
            aria-label="Theme"
            value={[o.theme]}
            onValueChange={(v) => v[0] && update({ theme: v[0] as Overrides["theme"] })}
          >
            {THEMES.map((t) => (
              <ToggleGroupItem key={t} value={t} data-theme-option={t} className="capitalize">
                {t}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="miy-brand-hex">Brand colour</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Brand colour"
              value={HEX.test(hex) && hex.length === 7 ? hex : DEFAULT_BRAND}
              onChange={(e) => commitBrand(e.target.value)}
              className="border-input size-9 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
            />
            <Input
              id="miy-brand-hex"
              aria-label="Brand colour hex"
              value={hex}
              onChange={(e) => setHex(e.target.value)}
              onBlur={(e) => commitBrand(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && commitBrand(e.currentTarget.value)}
              spellCheck={false}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="miy-radius">Radius</Label>
          <Select
            items={RADIUS_OPTIONS.map((r) => ({ label: r === DEFAULT_RADIUS ? `${r} (default)` : r, value: r }))}
            value={o.radius ?? DEFAULT_RADIUS}
            onValueChange={(v) => v && update({ radius: v === DEFAULT_RADIUS ? null : v })}
          >
            <SelectTrigger id="miy-radius" aria-label="Radius" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RADIUS_OPTIONS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r === DEFAULT_RADIUS ? `${r} (default)` : r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-2">
          <Label>Size</Label>
          <ToggleGroup
            variant="outline"
            aria-label="Size"
            value={[o.size]}
            onValueChange={(v) => v[0] && update({ size: v[0] as Overrides["size"] })}
          >
            {SIZES.map((s) => (
              <ToggleGroupItem key={s} value={s} data-size-option={s} className="capitalize">
                {s}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="flex gap-2">
          <CopyButton text={css} label="Copy tokens" />
          <Button type="button" variant="outline" size="sm" onClick={reset}>
            Reset all
          </Button>
        </div>
        <Separator />
      </section>
    </RightPanelPortal>
  );
}
