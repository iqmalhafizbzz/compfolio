import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { brand, colors } from "../system/tokens/token-values";
import { buildSemanticCss } from "./build-tokens";

const css = buildSemanticCss({ colors, brand });
const rootBlock = css.slice(css.indexOf("\n:root {"), css.indexOf("@theme inline"));

describe("buildSemanticCss", () => {
  it("emits surfaces as light-dark pairs and background as a surface reference", () => {
    expect(css).toContain("--surface-1: light-dark(#fafafa, #171717);");
    expect(css).toContain("--background: var(--surface-1);");
  });
  it("puts brand on primary and ring in :root only", () => {
    expect(css.match(/--primary: #6B97FF;/g)).toHaveLength(1);
    expect(css.match(/--ring: #6B97FF;/g)).toHaveLength(1);
    expect(rootBlock).toContain("--primary: #6B97FF;");
    expect(rootBlock).toContain("--ring: #6B97FF;");
    expect(css).not.toMatch(/\.(light|dark)\s*\{[^}]*--(primary|ring)(-foreground)?\s*:/);
    expect(css).toContain("--primary-foreground: #000000;");
    expect(".dark { --sidebar-primary: var(--primary); }").not.toMatch(/\.(light|dark)\s*\{[^}]*--(primary|ring)(-foreground)?\s*:/);
    expect(".dark { --primary-foreground: #000; }").toMatch(/\.(light|dark)\s*\{[^}]*--(primary|ring)(-foreground)?\s*:/);
  });
  it("re-declares theme colours on .light and .dark so subtrees can flip", () => {
    expect(css).toMatch(/:root,\s*\.light,\s*\.dark \{[^}]*--surface-1: light-dark/);
  });
  it("emits shadcn's sidebar tokens like every other token, referencing existing ones", () => {
    expect(css).toContain("--sidebar: var(--surface-2);");
    expect(css).toContain("--sidebar-primary: var(--primary);");
    expect(css).toContain("--sidebar-ring: var(--ring);");
    for (const n of ["sidebar", "sidebar-foreground", "sidebar-primary", "sidebar-primary-foreground", "sidebar-accent", "sidebar-accent-foreground", "sidebar-border", "sidebar-ring"])
      expect(css).toContain(`--color-${n}: var(--${n});`);
    expect(rootBlock).not.toContain("--sidebar");
  });
  it("derives chart-1..5 as lightness steps of the brand with no colour literals, exposed to Tailwind", () => {
    expect(css).toContain("--chart-1: var(--primary);");
    for (let i = 2; i <= 5; i++) expect(css).toMatch(new RegExp(`--chart-${i}: oklch\\(from var\\(--primary\\) calc\\([^;]*mod\\([^;]*\\) [^;]*h\\);`));
    expect(css).toMatch(/@supports not \(width: mod\(1px, 1px\)\) \{[^@]*--chart-2: oklch\(from var\(--primary\) 0\.35 min\([^@]*--chart-5: oklch\(from var\(--primary\) 0\.8 /);
    for (let i = 1; i <= 5; i++) expect(css).toContain(`--color-chart-${i}: var(--chart-${i});`);
    expect(rootBlock).not.toContain("--chart");
  });
  it("derives brand tokens from values.brand", () => {
    const out = buildSemanticCss({ colors, brand: "#1e40af" });
    expect(out).toContain("--primary: #1e40af;");
    expect(out).toContain("--ring: #1e40af;");
    expect(out).toContain("--primary-foreground: #ffffff;");
    expect(out).not.toContain("#6B97FF");
  });
  it("matches the committed semantic.css", () => {
    const committed = readFileSync(new URL("../system/tokens/semantic.css", import.meta.url), "utf8");
    expect(committed).toBe(css);
  });
  // Shadows arrive in a later task (Task 7); this guards whatever is emitted until then.
  it("never wraps a shadow in light-dark", () => {
    expect(css).not.toMatch(/--shadow[^;]*light-dark\(/);
  });
  it("exposes tokens to Tailwind", () => {
    expect(css).toContain("--color-surface-8: var(--surface-8);");
    expect(css).toContain("--color-hover: var(--hover);");
    expect(css).toContain("--radius-md: calc(var(--radius) * 0.8);");
    expect(css).toContain("--radius: 0.625rem;");
  });
  it("defines z-index utilities", () => {
    expect(css).toContain("@utility z-tooltip");
    expect(css).toMatch(/@utility z-modal \{\s*z-index: 50;/);
  });
});
