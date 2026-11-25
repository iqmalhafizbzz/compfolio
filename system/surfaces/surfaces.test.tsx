// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildSurfacesCss } from "../../scripts/lib/surfaces-css";
import { Elevated } from "./elevated";
import { nestedRadius } from "./shape";
import { surfaceClasses } from "./surface-classes";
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
  it("defaults useSurface to 1", () => {
    function Level() {
      return <output data-testid="lvl">{useSurface()}</output>;
    }
    render(<Level />);
    expect(screen.getByTestId("lvl").textContent).toBe("1");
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
  it("is declared on the same selector as the theme colours and has no theme-only blocks", () => {
    expect(css).toMatch(/:root,\s*\.light,\s*\.dark \{/);
    expect(css).not.toMatch(/\}\s*\.(light|dark)\s*\{/);
  });
  it("exposes shadow-surface-N to Tailwind", () => {
    expect(css).toContain("--shadow-surface-8: var(--shadow-8);");
  });
  it("matches the committed surfaces.css", () => {
    expect(readFileSync(resolve("system/surfaces/surfaces.css"), "utf8")).toBe(css);
  });
});
