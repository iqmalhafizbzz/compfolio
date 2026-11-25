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
