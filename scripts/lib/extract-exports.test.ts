import { describe, expect, it } from "vitest";
import { extractExports } from "./extract-exports";

const SOURCE = `import { x } from "y"

function helper() {
  return 1
}

/** Primary. */
export function Alpha() {
  return <div>{helper()}</div>
}

export const Beta = () => {
  return <span />
}

export const LIMIT = 3;
`;

describe("extractExports", () => {
  const out = extractExports(SOURCE, "fixture.tsx");

  it("returns exported functions and consts in declaration order", () => {
    expect(out.map((e) => e.name)).toEqual(["Alpha", "Beta", "LIMIT"]);
  });

  it("keeps the exact declaration text, JSDoc and export keyword", () => {
    expect(out[0].code).toBe("/** Primary. */\nexport function Alpha() {\n  return <div>{helper()}</div>\n}");
    expect(out[1].code.startsWith("export const Beta")).toBe(true);
    expect(out[1].code.endsWith("}")).toBe(true);
    expect(out[2].code).toBe("export const LIMIT = 3;");
  });

  it("omits non-exported helpers", () => {
    expect(out.some((e) => e.name === "helper")).toBe(false);
  });
});

describe("extractExports edge cases", () => {
  it("skips declarations exported only via an export list", () => {
    const out = extractExports("function H() {}\nexport { H }\nexport function K() {}\n", "f.tsx");
    expect(out.map((e) => e.name)).toEqual(["K"]);
  });

  it("returns one entry per overloaded function, spanning signatures to implementation", () => {
    const src = "export function A(): void\nexport function A(x?: number): void {\n  return\n}\n";
    const out = extractExports(src, "f.tsx");
    expect(out).toEqual([{ name: "A", code: src.trimEnd() }]);
  });

  it("emits one entry per declarator, sharing the statement text", () => {
    const out = extractExports("export const a = 1, b = 2;\n", "f.tsx");
    expect(out).toEqual([
      { name: "a", code: "export const a = 1, b = 2;" },
      { name: "b", code: "export const a = 1, b = 2;" },
    ]);
  });

  it("emits one entry per identifier bound by destructuring", () => {
    const out = extractExports("export const { p, q: [r] } = obj;\n", "f.tsx");
    expect(out.map((e) => e.name)).toEqual(["p", "r"]);
  });
});
