import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ESLint } from "eslint";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { compfolioConfig } from "./index";

let root: string;
let eslint: ESLint;

function meta(name: string, status: string) {
  return JSON.stringify({
    name, layer: "ui", status, description: "fixture", deps: [], registryDeps: [],
    upstream: null, files: [], lintExempt: [], figmaUrl: null, codeConnect: null,
  });
}
function write(rel: string, text: string) {
  mkdirSync(join(root, rel, ".."), { recursive: true });
  writeFileSync(join(root, rel), text);
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "compfolio-lint-"));
  write("ui/stocky/meta.json", meta("stocky", "stock"));
  write("ui/mine/meta.json", meta("mine", "personalised"));
  write("system/utils/meta.json", meta("utils", "stock"));
  write("tsconfig.paths.json", JSON.stringify({
    compilerOptions: { paths: {
      "@/components/ui/x": ["./ui/mine/x.tsx"],
      "@/components/composites/y": ["./composites/y/y.tsx"],
      "@/lib/helper": ["./system/utils/helper.ts"],
    } },
  }));
  write("ui/mine/x.tsx", "export const X = 1;\n");
  write("composites/y/y.tsx", "export const Y = 1;\n");
  write("system/utils/helper.ts", "export const h = 1;\n");
  eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: compfolioConfig(root) });
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function lint(file: string, code: string) {
  const [res] = await eslint.lintText(code, { filePath: join(root, file) });
  return res.messages;
}
const img = `export const A = () => <img src="a.png" />;\n`;

describe("compfolioConfig", () => {
  it("system may not import ui", async () => {
    const m = await lint("system/utils/a.ts", `import { X } from "@/components/ui/x";\nexport const a = X;\n`);
    expect(m.filter((x) => x.ruleId?.startsWith("boundaries/") && x.severity === 2)).toHaveLength(1);
  });

  it("system may not import composites; ui may not import composites", async () => {
    const a = await lint("system/utils/a.ts", `import { Y } from "@/components/composites/y";\nexport const a = Y;\n`);
    const b = await lint("ui/mine/b.tsx", `import { Y } from "@/components/composites/y";\nexport const b = Y;\n`);
    for (const m of [a, b]) expect(m.filter((x) => x.ruleId?.startsWith("boundaries/") && x.severity === 2)).toHaveLength(1);
  });

  it("allows ui to import system and system to import system", async () => {
    const a = await lint("ui/mine/c.tsx", `import { h } from "@/lib/helper";\nexport const c = h;\n`);
    const b = await lint("system/utils/d.ts", `import { h } from "./helper";\nexport const d = h;\n`);
    expect([...a, ...b].filter((x) => x.ruleId?.startsWith("boundaries/"))).toEqual([]);
  });

  it("jsx-a11y violation is an error in a strict file", async () => {
    const m = await lint("ui/mine/img.tsx", img);
    expect(m.find((x) => x.ruleId === "jsx-a11y/alt-text")?.severity).toBe(2);
  });

  it("the same violation is a warning in a stock file", async () => {
    const m = await lint("ui/stocky/img.tsx", img);
    expect(m.find((x) => x.ruleId === "jsx-a11y/alt-text")?.severity).toBe(1);
  });

  it("composites and the docs app are strict", async () => {
    for (const file of ["composites/y/img.tsx", "apps/docs/app/img.tsx"]) {
      const m = await lint(file, img);
      expect(m.find((x) => x.ruleId === "jsx-a11y/alt-text")?.severity, file).toBe(2);
    }
  });

  it("React Compiler rules error in composites and warn in apps/docs", async () => {
    const code = `import { useEffect, useState } from "react";
export function C() {
  const [r, setR] = useState(false);
  useEffect(() => { setR(true); }, []);
  const Inner = () => <div />;
  return <Inner key={String(r)} />;
}
`;
    for (const [file, severity] of [["composites/y/c.tsx", 2], ["apps/docs/components/c.tsx", 1]] as const) {
      const m = await lint(file, code);
      for (const rule of ["react-hooks/set-state-in-effect", "react-hooks/static-components"]) {
        expect(m.find((x) => x.ruleId === rule)?.severity, `${file} ${rule}`).toBe(severity);
      }
    }
  });

  it("never lints generated or vendored files", async () => {
    for (const file of ["apps/docs/lib/generated/g.tsx", "apps/docs/lib/foo-index.ts", "scripts/fixtures/a/b.tsx"]) {
      expect(await eslint.isPathIgnored(join(root, file)), file).toBe(true);
    }
  });
});

describe("compfolioConfig with no stock piece", () => {
  it("builds and lints when every piece is personalised", async () => {
    const dir = mkdtempSync(join(tmpdir(), "compfolio-nostock-"));
    try {
      mkdirSync(join(dir, "ui/only"), { recursive: true });
      writeFileSync(join(dir, "ui/only/meta.json"), meta("only", "personalised"));
      const e = new ESLint({ cwd: dir, overrideConfigFile: true, overrideConfig: compfolioConfig(dir) });
      const [res] = await e.lintText(img, { filePath: join(dir, "ui/only/img.tsx") });
      expect(res.messages.find((x) => x.ruleId === "jsx-a11y/alt-text")?.severity).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
