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
    expect(doc.inherits).toEqual({ kind: "element", name: "div" });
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

  it("returns null when the PascalCase name is only a type (a hook piece such as fluid-hover)", () => {
    expect(extractComponentProps("export type Thing = { a: string }", "x.tsx", "Thing")).toBeNull();
    expect(extractComponentProps("export interface Thing { a: string }", "x.tsx", "Thing")).toBeNull();
  });

  it("returns a result for compound components (Dialog) without crashing", () => {
    const doc = extractComponentProps(read("ui/dialog/dialog.tsx"), "dialog.tsx", "Dialog");
    expect(doc?.component).toBe("Dialog");
    expect(Array.isArray(doc?.props)).toBe(true);
  });
});

describe("inheritance kinds and prop forms", () => {
  const run = (src: string, c: string) => extractComponentProps(src, "x.tsx", c)!;

  it("alert-dialog part -> base-ui AlertDialog.Root", () => {
    expect(extractComponentProps(read("ui/alert-dialog/alert-dialog.tsx"), "a.tsx", "AlertDialog")?.inherits).toEqual({
      kind: "base-ui",
      name: "AlertDialog.Root",
    });
  });

  it("uses the imported Base UI name when aliased (Dialog as SheetPrimitive)", () => {
    const src = `import * as React from "react"
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog"
function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root {...props} />
}
export { Sheet }`;
    expect(extractComponentProps(src, "sheet.tsx", "Sheet")?.inherits).toEqual({ kind: "base-ui", name: "Dialog.Root" });
  });

  it("a part without a sub-part -> base-ui Button", () => {
    expect(extractComponentProps(read("ui/button/button.tsx"), "b.tsx", "Button")?.inherits).toEqual({ kind: "base-ui", name: "Button" });
  });

  it("useRender.ComponentProps<\"span\"> -> element span", () => {
    const doc = extractComponentProps(read("ui/badge/badge.tsx"), "badge.tsx", "Badge")!;
    expect(doc.inherits).toEqual({ kind: "element", name: "span" });
    expect(doc.props.map((p) => p.name)).toContain("variant");
  });

  it("an undeterminable inherit is null", () => {
    expect(run(`function A(p: Foo) { return null }\nexport { A }`, "A").inherits).toBeNull();
  });

  it("a cva boolean variant is type boolean with no options", () => {
    const doc = run(
      `import { cva, type VariantProps } from "class-variance-authority"
const v = cva("x", { variants: { loud: { true: "a", false: "b" } }, defaultVariants: { loud: false } })
function A(p: VariantProps<typeof v>) { return null }
export { A }`,
      "A",
    );
    expect(doc.props).toEqual([{ name: "loud", type: "boolean", required: false, defaultValue: "false", options: null }]);
  });

  it("interface-declared props are read", () => {
    const doc = run(
      `interface AProps { id: string; tone?: "a" | "b" }
function A(p: AProps) { return null }
export { A }`,
      "A",
    );
    expect(doc.props.map((p) => [p.name, p.required, p.options])).toEqual([
      ["id", true, null],
      ["tone", false, ["a", "b"]],
    ]);
  });

  it("a single string literal type is not an option list", () => {
    const doc = run(`function A(p: { kind?: "only" }) { return null }\nexport { A }`, "A");
    expect(doc.props[0].options).toBeNull();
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
