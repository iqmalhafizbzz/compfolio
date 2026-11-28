"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useSizeContext } from "@/lib/size-context";
import {
  DEFAULT_OVERRIDES,
  DEFAULT_RADIUS,
  FONTS,
  KNOWN_VARS,
  STORAGE_VERSION,
  parseSaved,
  RADIUS_OPTIONS,
  STORAGE_KEY,
  THEME_EVENT,
  installPrompt,
  overridesToCss,
  overridesToCssVars,
  type Overrides,
} from "../lib/make-it-yours";
import { CopyButton } from "./copy-button";
import { RightPanelPortal } from "./right-panel";

const SIZES: Overrides["size"][] = ["default", "compact"];
const DEFAULT_BRAND = "#6B97FF";
const SANS_FONTS = FONTS.filter((f) => f.kind === "sans");
const MONO_FONTS = FONTS.filter((f) => f.kind === "mono");
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function applyTheme(theme: Overrides["theme"]) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

function load(): Overrides {
  try {
    return parseSaved(localStorage.getItem(STORAGE_KEY)) ?? DEFAULT_OVERRIDES;
  } catch {
    return DEFAULT_OVERRIDES;
  }
}

const DEFAULT_FONT = "default";

/** One font Select: `null` (the default stack) is the first option. */
function FontSelect({
  id,
  label,
  fonts,
  defaultLabel,
  value,
  onChange,
}: {
  id: string;
  label: string;
  fonts: typeof FONTS;
  defaultLabel: string;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const items = [{ label: defaultLabel, value: DEFAULT_FONT }, ...fonts.map((f) => ({ label: f.label, value: f.id }))];
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select items={items} value={value ?? DEFAULT_FONT} onValueChange={(v) => v && onChange(v === DEFAULT_FONT ? null : v)}>
        <SelectTrigger id={id} aria-label={label} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((i) => (
            <SelectItem key={i.value} value={i.value}>
              {i.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Header-less panel section: brand, radius and size, applied to <html> and remembered across pages and reloads. */
export function MakeItYours() {
  const [o, setO] = React.useState<Overrides>(DEFAULT_OVERRIDES);
  const [hex, setHex] = React.useState(DEFAULT_BRAND);
  const [ready, setReady] = React.useState(false);
  const { setSize } = useSizeContext();
  const applied = React.useRef<string[]>([...KNOWN_VARS]);

  // Restore after hydration (state must start at the defaults to match the server render). Theme and CSS variables were
  // already applied by the inline script in layout.tsx; this only syncs the controls and the size provider.
  React.useEffect(() => {
    const saved = load();
    setO(saved);
    setHex(saved.brand ?? DEFAULT_BRAND);
    setSize(saved.size);
    setReady(true);
  }, [setSize]);

  // The top-bar ThemeToggle announces its choice here; theme stays part of the saved overrides.
  React.useEffect(() => {
    const onTheme = (e: Event) => setO((prev) => ({ ...prev, theme: (e as CustomEvent<Overrides["theme"]>).detail }));
    window.addEventListener(THEME_EVENT, onTheme);
    return () => window.removeEventListener(THEME_EVENT, onTheme);
  }, []);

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
    if (o.fluidHover) delete root.dataset.fluidHover;
    else root.dataset.fluidHover = "off";
    try {
      if (JSON.stringify(o) === JSON.stringify(DEFAULT_OVERRIDES)) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: STORAGE_VERSION, ...o, vars }));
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
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: DEFAULT_OVERRIDES.theme }));
    setHex(DEFAULT_BRAND);
    setSize("default");
  }

  const css = overridesToCss(o);

  return (
    <RightPanelPortal slot="styler">
      <section data-make-it-yours aria-label="Styler" className="flex flex-col gap-4">
        <h2 className="text-sm font-medium">Styler</h2>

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

        <FontSelect id="miy-font" label="Font" fonts={SANS_FONTS} defaultLabel="System (default)" value={o.fontSans} onChange={(v) => update({ fontSans: v })} />
        <FontSelect
          id="miy-font-heading"
          label="Heading font"
          fonts={SANS_FONTS}
          defaultLabel="Same as font (default)"
          value={o.fontHeading}
          onChange={(v) => update({ fontHeading: v })}
        />
        <FontSelect id="miy-font-mono" label="Code font" fonts={MONO_FONTS} defaultLabel="System (default)" value={o.fontMono} onChange={(v) => update({ fontMono: v })} />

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

        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="miy-fluid-hover">Fluid hover</Label>
          <Switch id="miy-fluid-hover" checked={o.fluidHover} onCheckedChange={(v) => update({ fluidHover: v })} />
        </div>

        <div className="flex flex-wrap gap-2">
          <CopyButton text={css} label="Copy tokens" />
          <CopyButton text={installPrompt(css, o)} label="Copy install prompt" />
          <Button type="button" variant="outline" size="sm" onClick={reset}>
            Reset all
          </Button>
        </div>
      </section>
    </RightPanelPortal>
  );
}
