import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { order, pieces } from "../apps/docs/lib/generated/docs-data";
import { props } from "../apps/docs/lib/generated/props";
import { LLMS_DIR, buildOutputs, genLlmsFull, genLlmsTxt, genPieceMd } from "./build-llms";

const repo = resolve(fileURLToPath(import.meta.url), "../..");
const read = (p: string) => readFileSync(resolve(repo, p), "utf8");

describe("genPieceMd", () => {
  const md = genPieceMd(pieces["button"], props["button"]);
  it("has the title, a tsx example starting with export function, and agent rules", () => {
    expect(md).toContain("# Button");
    expect(md).toMatch(/```tsx\nexport function/);
    expect(md).toContain("## Agent rules");
    expect(md).toContain("npx shadcn@4.23.0 add @compfolio/button");
  });
  it("demotes agent-rule headings under ## Agent rules", () => {
    const rules = md.slice(md.indexOf("## Agent rules") + 3);
    expect(rules).not.toMatch(/^#{1,2} /m);
  });
  it("includes a props table when props exist", () => {
    expect(md).toContain("## API");
    expect(md).toContain("| variant |");
  });
});

describe("llms.txt", () => {
  const txt = genLlmsTxt(pieces, order);
  it("lists every piece", () => {
    for (const n of order) expect(txt).toContain(`- [${pieces[n].title}](/c/${n}.md): ${pieces[n].description}`);
  });
});

describe("llms-full.txt", () => {
  it("concatenates every page in order", () => {
    const full = genLlmsFull(pieces, props, order);
    let at = -1;
    for (const n of order) {
      const i = full.indexOf(genPieceMd(pieces[n], props[n] ?? null));
      expect(i).toBeGreaterThan(at);
      at = i;
    }
  });
});

describe("committed generated files", () => {
  const out = buildOutputs(pieces, props, order);
  it("every output equals the committed file", () => {
    for (const [path, text] of Object.entries(out)) expect(read(path)).toBe(text);
  });
  it("has no stale c/*.md", () => {
    const dir = resolve(repo, LLMS_DIR, "c");
    if (!existsSync(dir)) return;
    const have = readdirSync(dir).map((f) => `${LLMS_DIR}/c/${f}`).sort();
    expect(have).toEqual(Object.keys(out).filter((p) => p.includes("/c/")).sort());
  });
});
