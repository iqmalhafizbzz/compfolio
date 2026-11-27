import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { STYLE_MAP_PATH, buildStyleMap, genStyleMap } from "./gen-style-map";
import { STYLE_MAP } from "../apps/docs/lib/generated/style-map";

const repo = resolve(fileURLToPath(import.meta.url), "../..");

describe("style map", () => {
  it("maps cn-button-size-default to its token classes", () => {
    expect(STYLE_MAP["cn-button-size-default"]).toContain("h-(--control)");
  });
  it("committed file equals genStyleMap over the repo", () => {
    expect(readFileSync(resolve(repo, STYLE_MAP_PATH), "utf8")).toBe(genStyleMap(buildStyleMap(repo)));
  });
});
