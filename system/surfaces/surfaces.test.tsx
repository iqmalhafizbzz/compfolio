// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildSurfacesCss } from "../../scripts/lib/surfaces-css";
import { Elevated } from "./elevated";
import { nestedRadius } from "./shape";
import { clampLevel, MAX_SURFACE, surfaceClasses } from "./surface-classes";
import { SurfaceProvider, useSurface } from "./surface-context";

afterEach(cleanup);

describe("Elevated", () => {
  it("lifts a level-1 page by the offset", () => {
    render(<Elevated offset={2} data-testid="a" />);
    expect(screen.getByTestId("a").className).toContain("bg-surface-3");
  });
  it("accumulates through nesting", () => {
    render(
      <Elevated offset={4}>
        <Elevated offset={2} data-testid="inner" />
      </Elevated>,
    );
    expect(screen.getByTestId("inner").className).toContain("bg-surface-7");
  });
  it("caps at 8", () => {
    render(
      <SurfaceProvider value={7}>
        <Elevated offset={4} data-testid="a" />
      </SurfaceProvider>,
    );
    expect(screen.getByTestId("a").className).toContain("bg-surface-8");
  });
  it("lets shadowLevel differ from the background level", () => {
    render(
      <SurfaceProvider value={5}>
        <Elevated offset={2} shadowLevel={3} data-testid="a" />
      </SurfaceProvider>,
    );
    const cls = screen.getByTestId("a").className;
    expect(cls).toContain("bg-surface-7");
    expect(cls).toContain("shadow-surface-3");
  });
  it("re-provides its level and adds a forced-colours edge", () => {
    function Level() {
      return <output data-testid="lvl">{useSurface()}</output>;
    }
    render(
      <Elevated offset={2} data-testid="a" className="p-2">
        <Level />
      </Elevated>,
    );
    expect(screen.getByTestId("lvl").textContent).toBe("3");
    const el = screen.getByTestId("a");
    expect(el.style.outline).toBe("1px solid transparent");
    expect(el.className).toContain("p-2");
  });
  it("keeps the provided level within 1..8 for odd offsets", () => {
    function Level() {
      return <output data-testid="lvl">{useSurface()}</output>;
    }
    const levelFor = (offset: number) => {
      const { unmount } = render(
        <Elevated offset={offset}>
          <Level />
        </Elevated>,
      );
      const text = screen.getByTestId("lvl").textContent;
      unmount();
      return text;
    };
    expect(levelFor(0)).toBe("1");
    expect(levelFor(-5)).toBe("1");
    expect(levelFor(1.6)).toBe("3");
    expect(levelFor(Number.NaN)).toBe("1");
  });
  it("defaults useSurface to 1", () => {
    function Level() {
      return <output data-testid="lvl">{useSurface()}</output>;
    }
    render(<Level />);
    expect(screen.getByTestId("lvl").textContent).toBe("1");
  });
});

describe("SurfaceProvider offset", () => {
  function Level() {
    return <output data-testid="lvl">{useSurface()}</output>;
  }
  it("lifts from the current level without rendering an element", () => {
    const { container } = render(
      <SurfaceProvider value={5}>
        <SurfaceProvider offset={2}>
          <Level />
        </SurfaceProvider>
      </SurfaceProvider>,
    );
    expect(screen.getByTestId("lvl").textContent).toBe("7");
    expect(container.innerHTML).toBe('<output data-testid="lvl">7</output>');
  });
  it("lifts from the page (level 1) and caps at 8", () => {
    render(
      <SurfaceProvider offset={2}>
        <SurfaceProvider offset={4}>
          <SurfaceProvider offset={4}>
            <Level />
          </SurfaceProvider>
        </SurfaceProvider>
      </SurfaceProvider>,
    );
    expect(screen.getByTestId("lvl").textContent).toBe("8");
  });
});

describe("surfaceClasses", () => {
  it("clamps both levels to 1..8", () => {
    expect(surfaceClasses(0)).toBe("bg-surface-1 shadow-surface-1");
    expect(surfaceClasses(12, 20)).toBe("bg-surface-8 shadow-surface-8");
    expect(surfaceClasses(5, 2)).toBe("bg-surface-5 shadow-surface-2");
  });
});

describe("nestedRadius", () => {
  it("subtracts inset and border, never below 0", () => {
    expect(nestedRadius(12, 4)).toBe(8);
    expect(nestedRadius(4, 6)).toBe(0);
    expect(nestedRadius(12, 4, 1)).toBe(7);
  });
});

describe("surfaces.css", () => {
  const css = buildSurfacesCss();
  const value = (name: string) => css.match(new RegExp(`--${name}: ([^;]+);`))?.[1] ?? "";
  const layers = (name: string) => value(name).split(/,\s*(?![^(]*\))/);
  const lightOnly = (l: string) => /light-dark\(var\(--shadow-color\), transparent\)/.test(l);

  it("defines the shadow colour", () => {
    expect(css).toContain("--shadow-color: rgb(0 0 0 / 6%);");
  });
  it("level 1 has a light ring and a dark inner ring", () => {
    expect(layers("shadow-1")).toEqual([
      "0 0 0 1px light-dark(var(--shadow-color), transparent)",
      "inset 0 0 0 1px light-dark(transparent, #ffffff05)",
    ]);
  });
  it("level 8 has the ring plus exactly 7 doubling drops in the light theme", () => {
    const light = layers("shadow-8").filter(lightOnly);
    expect(light).toHaveLength(8);
    expect(light.slice(1).map((l) => l.split(" ").slice(0, 4).join(" "))).toEqual([
      "0 1px 1px -0.5px",
      "0 3px 3px -1.5px",
      "0 6px 6px -3px",
      "0 12px 12px -6px",
      "0 24px 24px -12px",
      "0 48px 48px -24px",
      "0 96px 96px -48px",
    ]);
  });
  it("level 3 carries the dark outer ring #0000001f", () => {
    expect(layers("shadow-3")).toContain("0 0 0 1px light-dark(transparent, #0000001f)");
  });
  it("inset variants swap the light ring for an inset one", () => {
    expect(layers("shadow-2-inset")[0]).toBe("inset 0 0 0 1px light-dark(var(--shadow-color), transparent)");
    expect(layers("shadow-3-inset").filter(lightOnly)).toHaveLength(3);
  });
  it("declares every shadow in one :root, .light, .dark rule, with only @theme besides", () => {
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = [...stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim().replace(/\s+/g, " "), m[2]]);
    expect(rules.map(([sel]) => sel)).toEqual([":root, .light, .dark", "@theme inline"]);
    expect(rules[0][1]).toContain("--shadow-8:");
    expect(rules[0][1]).toContain("--shadow-3-inset:");
    expect(rules[1][1]).not.toContain("--shadow-8:");
  });
  // Expected values written out from the design table, independent of the generator.
  const table: [number, string | null, string, string | null, number][] = [
    [1, null, "05", null, 0],
    [2, "03", "05", null, 1],
    [3, "05", "05", "1f", 2],
    [4, "05", "0a", "24", 3],
    [5, "0a", "0a", "29", 4],
    [6, "0a", "0f", "2e", 5],
    [7, "0f", "0f", "33", 6],
    [8, "0f", "0f", "38", 7],
  ];
  const darkLayers = (name: string) =>
    layers(name)
      .filter((l) => !lightOnly(l))
      .map((l) => l.replace(/light-dark\(transparent, (#[0-9a-f]+)\)/, "$1"));
  const expectedDark = (hi: string | null, ring: string, outer: string | null, drops: number) => [
    ...(hi ? [`inset 0 1px 0 0 #ffffff${hi}`] : []),
    `inset 0 0 0 1px #ffffff${ring}`,
    ...(outer ? [`0 0 0 1px #000000${outer}`] : []),
    ...[1, 3, 6, 12, 24, 48, 96].slice(0, drops).map((o) => `0 ${o}px ${o}px ${-o / 2}px #0000002e`),
  ];
  it.each(table)("level %i dark layers match the table", (n, hi, ring, outer, drops) => {
    expect(darkLayers(`shadow-${n}`)).toEqual(expectedDark(hi, ring, outer, drops));
    expect(layers(`shadow-${n}`).filter(lightOnly)).toHaveLength(n);
  });
  it.each([2, 3])("level %i inset variant keeps the dark layers of its level", (n) => {
    const [, hi, ring, outer, drops] = table[n - 1];
    expect(darkLayers(`shadow-${n}-inset`)).toEqual(expectedDark(hi, ring, outer, drops));
  });
  it("exposes shadow-surface-N to Tailwind", () => {
    expect(css).toContain("--shadow-surface-8: var(--shadow-8);");
  });
  it("matches the committed surfaces.css", () => {
    expect(readFileSync(resolve(__dirname, "surfaces.css"), "utf8")).toBe(css);
  });
});

describe("surface-classes.ts is usable from Server Components", () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const IMPORT = /(?:from|import)\s*\(?\s*["']([^"']+)["']/g;
  const alias = (spec: string) => (spec.startsWith("@/lib/") ? `./${spec.slice("@/lib/".length)}` : spec);

  function closure(file: string, seen = new Set<string>()): Set<string> {
    if (seen.has(file)) return seen;
    seen.add(file);
    const src = readFileSync(file, "utf8");
    for (const [, spec] of src.matchAll(IMPORT)) {
      const rel = alias(spec);
      if (!rel.startsWith(".")) continue;
      const base = resolve(dirname(file), rel);
      const hit = [".ts", ".tsx"].map((e) => base + e).find((f) => existsSync(f));
      if (hit) closure(hit, seen);
    }
    return seen;
  }

  it("neither it nor anything it imports carries a use client directive", () => {
    const files = [...closure(resolve(dir, "surface-classes.ts"))];
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(readFileSync(f, "utf8"), f).not.toMatch(/^\s*["']use client["']/m);
  });

  it("clamps non-finite levels: +Infinity to the top, -Infinity and NaN to 1", () => {
    expect(clampLevel(Infinity)).toBe(MAX_SURFACE);
    expect(clampLevel(-Infinity)).toBe(1);
    expect(clampLevel(Number.NaN)).toBe(1);
    expect(surfaceClasses(Infinity)).toBe("bg-surface-8 shadow-surface-8");
  });
});
