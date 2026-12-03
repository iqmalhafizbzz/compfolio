import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cn } from "../system/utils/utils";
import { STYLE_MAP } from "../apps/docs/lib/generated/style-map";

const repo = resolve(fileURLToPath(import.meta.url), "../..");

/**
 * The docs load style.css in @layer components, so a component's own base utility (utilities layer) beats every hook
 * rule. In an install, tailwind-merge keeps a hook's *variant* class (`focus-visible:border-ring`) next to the
 * component's base utility (`border-transparent`), and the variant wins in its state. So the docs differ from an install
 * wherever a hook has a variant class in the same merge group as an own base utility on the same element.
 * This test computes those cases and fails on any new one. Add a line below only after deciding it is acceptable.
 * Ignored: hooks aimed at children (`*:`, `**:`) or pseudo-elements (`before:`, `after:`, ...), and own classes that carry a modifier.
 */
const KNOWN: Record<string, string> = {
  "accordion/accordion.tsx | focus-visible:border-ring vs border-transparent":
    "Docs: no focus border colour on the accordion trigger; installs show it on keyboard focus.",
  "alert/alert.tsx | has-data-[slot=alert-action]:relative vs relative":
    "Same value either way; no visible difference.",
  "navigation-menu/navigation-menu.tsx | group-data-[viewport=false]/navigation-menu:duration-300 vs duration-[0.35s]":
    "Docs: always 0.35s; installs use 0.3s when the viewport is off.",
  "navigation-menu/navigation-menu.tsx | data-ending-style:duration-150 vs duration-[0.35s]":
    "Docs: exit takes 0.35s; installs use 0.15s while ending.",
  "questionnaire/questionnaire.tsx | sm:min-h-9 vs min-h-11":
    "Docs: actions stay min-h-11 at sm and up; installs drop to min-h-9.",
  "sidebar/sidebar.tsx | group-data-[collapsible=icon]:hidden vs flex":
    "Docs: the element stays display:flex when the sidebar is collapsed to icons; installs hide it.",
};

const MOD = /^((?:[^:[]|\[[^\]]*\])*:)/;
const SKIP_HOOK_MOD = /(^|:)(\*\*?|before|after|placeholder|file|selection|marker|backdrop|first-line|first-letter)(:|$)|^\[&|\*\*?:/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    if (f === "node_modules") return [];
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p) : /\.tsx$/.test(f) && !/examples|test/.test(f) ? [p] : [];
  });
}

export function divergences(): string[] {
  const found = new Set<string>();
  for (const file of sources(join(repo, "ui"))) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(/"([^"\n]*cn-[^"\n]*)"/g)) {
      const tokens = m[1].split(/\s+/);
      const own = tokens.filter((t) => !STYLE_MAP[t] && !MOD.test(t));
      for (const hook of tokens.filter((t) => STYLE_MAP[t])) {
        for (const cls of STYLE_MAP[hook].split(/\s+/)) {
          const mod = cls.match(MOD)?.[1];
          if (!mod || SKIP_HOOK_MOD.test(mod)) continue;
          const base = cls.slice(mod.length);
          for (const o of own) {
            if (cn(`${base} ${o}`) === o) found.add(`${file.slice(join(repo, "ui").length + 1)} | ${cls} vs ${o}`);
          }
        }
      }
    }
  }
  return [...found].sort();
}

describe("docs/install cascade differences", () => {
  it("only the known variant-vs-base divergences exist", () => {
    expect(divergences()).toEqual(Object.keys(KNOWN).sort());
  });
});
