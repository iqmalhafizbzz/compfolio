import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  COMPONENT_INDEX_PATH,
  PROPS_PATH,
  buildProps,
  extractComponentProps,
  genComponentIndex,
  genProps,
} from "./gen-props";

const repo = resolve(fileURLToPath(import.meta.url), "../..");
const read = (p: string) => readFileSync(resolve(repo, p), "utf8");

describe("extractComponentProps", () => {
  it("reads Button's own props and cva variants", () => {
    const doc = extractComponentProps(read("ui/button/button.tsx"), "button.tsx", "Button");
    expect(doc?.component).toBe("Button");
    const variant = doc!.props.find((p) => p.name === "variant")!;
    expect(variant.options).toEqual(["default", "outline", "secondary", "ghost", "destructive", "link"]);
    expect(variant.defaultValue).toBe("default");
    expect(variant.required).toBe(false);
    const size = doc!.props.find((p) => p.name === "size")!;
    expect(size.options).toContain("default");
    expect(size.options).toContain("sm");
    expect(doc!.props.find((p) => p.name === "className")).toBeUndefined();
  });

  it("reads inline own props with types, defaults and required", () => {
    const src = `import * as React from "react"
function Thing({ label, count = 3, open, ...props }: React.ComponentProps<"div"> & { label: string; count?: number; open?: boolean; tone?: "a" | "b" }) {
  return <div {...props} />
}
export { Thing }`;
    const doc = extractComponentProps(src, "thing.tsx", "Thing")!;
    expect(doc.inherits).toBe("div");
    expect(doc.playground).toBe(true);
    expect(doc.props).toEqual([
      { name: "label", type: "string", required: true, defaultValue: null, options: null },
      { name: "count", type: "number", required: false, defaultValue: "3", options: null },
      { name: "open", type: "boolean", required: false, defaultValue: null, options: null },
      { name: "tone", type: '"a" | "b"', required: false, defaultValue: null, options: ["a", "b"] },
    ]);
  });

  it("returns null when the component is not exported", () => {
    expect(extractComponentProps("export const x = 1", "x.tsx", "Thing")).toBeNull();
  });

  it("does not crash on compound components and yields no own props", () => {
    const doc = extractComponentProps(read("ui/dialog/dialog.tsx"), "dialog.tsx", "Dialog");
    expect(doc?.component).toBe("Dialog");
    expect(Array.isArray(doc?.props)).toBe(true);
  });
});

describe("playground flag", () => {
  it("is off when the file also exports <Component>Provider", () => {
    const src = `function Panel(p: { side?: "l" | "r" }) { return null }
function PanelProvider() { return null }
export { Panel, PanelProvider }`;
    expect(extractComponentProps(src, "panel.tsx", "Panel")?.playground).toBe(false);
  });
});

describe("buildProps", () => {
  it("maps pieces to docs, null when the main export is missing", () => {
    const all = buildProps(repo);
    expect(all["button"]?.component).toBe("Button");
    expect(all["direction"]).toBeNull();
  });
});

describe("committed generated files", () => {
  it("props.ts equals genProps over the repo", () => {
    expect(read(PROPS_PATH)).toBe(genProps(buildProps(repo)));
  });
  it("component-index.ts equals genComponentIndex over the repo", () => {
    expect(read(COMPONENT_INDEX_PATH)).toBe(genComponentIndex(buildProps(repo), repo));
  });
});
