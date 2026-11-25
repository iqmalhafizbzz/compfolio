import { fileURLToPath } from "node:url";
import stylelint from "stylelint";
import { describe, expect, it } from "vitest";
import config from "./stylelint.config.js";

const root = fileURLToPath(new URL("../..", import.meta.url));

async function lint(code: string, file = "apps/docs/app/authored.css") {
  const r = await stylelint.lint({
    code,
    codeFilename: `${root}${file}`,
    config,
    configBasedir: root,
  });
  const res = r.results[0];
  return {
    ignored: Boolean(res.ignored),
    messages: res.warnings.map((w) => w.text),
  };
}

describe("stylelint config", () => {
  it("rejects hex colours and names var(--…) tokens", async () => {
    const { messages } = await lint("a { color: #fff; }");
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatch(/var\(--/);
  });

  it.each(["rgb(0 0 0)", "hsl(0 0% 0%)", "oklch(0.5 0.1 200)", "lab(50% 0 0)", "red"])(
    "rejects colour literal %s",
    async (value) => {
      const { messages } = await lint(`a { background: ${value}; }`);
      expect(messages.length).toBeGreaterThan(0);
      expect(messages.join(" ")).toMatch(/var\(--/);
    },
  );

  it("rejects hand-written transitions and names --spring-*", async () => {
    const { messages } = await lint("a { transition: opacity 300ms ease-in; }");
    expect(messages.length).toBeGreaterThan(0);
    expect(messages.join(" ")).toMatch(/--spring-\*/);
  });

  it("rejects duration longhands and cubic-bezier", async () => {
    const a = await lint("a { transition-duration: 200ms; }");
    const b = await lint("a { animation-duration: 1s; }");
    const c = await lint("a { transition-timing-function: cubic-bezier(0.1, 0.2, 0.3, 1); }");
    for (const r of [a, b, c]) {
      expect(r.messages.length).toBeGreaterThan(0);
      expect(r.messages.join(" ")).toMatch(/--spring-\*/);
    }
  });

  it("accepts spring tokens, and keyframe names that contain a duration-like word", async () => {
    const a = await lint("a { transition: opacity var(--spring-fast-duration) var(--spring-fast-ease); }");
    const b = await lint("a { animation: fade-2s var(--spring-slow-duration); }");
    expect(a.messages).toEqual([]);
    expect(b.messages).toEqual([]);
  });

  it.each(["linear", "step-start", "step-end", "ease-in-out"])("rejects bare timing keyword %s", async (kw) => {
    const { messages } = await lint(`a { transition-timing-function: ${kw}; }`);
    expect(messages.length).toBeGreaterThan(0);
  });

  it("accepts Tailwind v4 at-rules", async () => {
    const { messages } = await lint(
      '@import "tailwindcss";\n@plugin "x";\n@source "../x";\n@custom-variant dark (&:is(.dark *));\n@theme inline { --color-a: var(--b); }\n@utility foo { color: var(--foreground); }\n@layer base { a { @apply text-foreground; } }\n@reference "x";',
    );
    expect(messages).toEqual([]);
  });

  it("accepts tokens and plain numbers in sizes", async () => {
    expect((await lint("a { color: var(--foreground); }")).messages).toEqual([]);
    expect(
      (await lint(":root { --control: 36px; }", "system/sizes/sizes.css")).messages,
    ).toEqual([]);
  });

  it("rejects colours in sizes.css", async () => {
    const { messages } = await lint("a { color: #fff; }", "system/sizes/sizes.css");
    expect(messages.length).toBeGreaterThan(0);
  });

  it.each([
    "system/tokens/semantic.css",
    "system/tokens/style.css",
    "system/tokens/primitives.css",
    "system/motion/motion.css",
    "system/typography/typography.css",
    "system/surfaces/surfaces.css",
    "scripts/fixtures/style-vega.css",
    "apps/docs/.next/x.css",
  ])("does not report on ignored file %s", async (file) => {
    const r = await lint("a { color: #fff; transition: a 1s ease-in; }", file);
    expect(r.messages).toEqual([]);
  });
});
