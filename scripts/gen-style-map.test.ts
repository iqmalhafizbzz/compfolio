import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LAYERED_STYLE_PATH, STYLE_MAP_PATH, buildStyleMap, genLayeredStyle, genStyleMap } from "./gen-style-map";
import { STYLE_MAP } from "../apps/docs/lib/generated/style-map";

const repo = resolve(fileURLToPath(import.meta.url), "../..");

describe("style map", () => {
  it("maps cn-button-size-default to its token classes", () => {
    expect(STYLE_MAP["cn-button-size-default"]).toContain("h-(--control)");
  });
  it("committed file equals genStyleMap over the repo", () => {
    expect(readFileSync(resolve(repo, STYLE_MAP_PATH), "utf8")).toBe(genStyleMap(buildStyleMap(repo)));
  });
  it("the docs' layered copy of style.css equals genLayeredStyle, with every hook rule inside @layer components", () => {
    const style = readFileSync(resolve(repo, "system/tokens/style.css"), "utf8");
    const layered = readFileSync(resolve(repo, LAYERED_STYLE_PATH), "utf8");
    expect(layered).toBe(genLayeredStyle(style));
    // The two directives Tailwind cannot nest stay above the layer.
    expect(layered.indexOf("@custom-variant")).toBeLessThan(layered.indexOf("@layer components"));
    expect(layered.indexOf("@utility")).toBeLessThan(layered.indexOf("@layer components"));
    expect(layered.indexOf(".cn-button-size-default")).toBeGreaterThan(layered.indexOf("@layer components"));
  });
  it("refuses a style.css whose hook rules hold a directive Tailwind cannot nest in a layer", () => {
    for (const d of ["@custom-variant dark (&:is(.dark *));", "@utility foo {\n}", '@import "x";']) {
      expect(() => genLayeredStyle(`/* head */\n\n/* MARK: A */\n.cn-a {}\n${d}\n`)).toThrow(/cannot sit inside @layer components/);
    }
  });
});
