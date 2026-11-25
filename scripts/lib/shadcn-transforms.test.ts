import { describe, expect, it } from "vitest";
import { collectDeps, convertExamples, replaceIconPlaceholders, rewriteImports } from "./shadcn-transforms";

describe("rewriteImports", () => {
  it("maps cn to the utils alias", () => {
    expect(rewriteImports('import { cn } from "cn"')).toBe('import { cn } from "@/lib/utils"');
  });

  it("maps registry ui, hooks, lib and example imports", () => {
    const src = [
      'import { Button } from "@/registry/bases/base/ui/button"',
      'import { useIsMobile } from "@/registry/bases/base/hooks/use-mobile"',
      'import { x } from "@/registry/bases/base/lib/highlighter"',
      'import { Example } from "@/registry/bases/base/components/example"',
    ].join("\n");
    expect(rewriteImports(src)).toBe(
      [
        'import { Button } from "@/components/ui/button"',
        'import { useIsMobile } from "@/hooks/use-mobile"',
        'import { x } from "@/lib/highlighter"',
        'import { Example } from "@/components/example"',
      ].join("\n"),
    );
  });

  it("leaves other imports alone", () => {
    const src = 'import * as React from "react"\nimport { cn2 } from "cn-extra"';
    expect(rewriteImports(src)).toBe(src);
  });
});

describe("replaceIconPlaceholders", () => {
  const imp = 'import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"\n';
  const icon = (lucide: string, extra = "") =>
    `<IconPlaceholder\n  lucide="${lucide}"\n  tabler="IconX"\n  hugeicons="XIcon"\n  phosphor="XPh"\n  remixicon="RiX"${extra}\n/>`;

  it("replaces the tag, keeping className and data-icon, and imports from lucide-react", () => {
    const src = `import * as React from "react"\n${imp}\nconst a = (\n  ${icon("ArrowRightIcon", '\n  className="size-4"\n  data-icon="inline-end"')}\n)\n`;
    const out = replaceIconPlaceholders(src, "x.tsx");
    expect(out).toContain('import { ArrowRightIcon } from "lucide-react"');
    expect(out).not.toContain("IconPlaceholder");
    expect(out).not.toContain("tabler");
    expect(out).toContain('<ArrowRightIcon className="size-4" data-icon="inline-end" />');
  });

  it("merges several icons into one sorted import", () => {
    const src = `${imp}\nconst a = ${icon("ZIcon")}\nconst b = ${icon("AIcon")}\nconst c = ${icon("ZIcon")}\n`;
    const out = replaceIconPlaceholders(src, "x.tsx");
    expect(out.match(/from "lucide-react"/g)).toHaveLength(1);
    expect(out).toContain('import { AIcon, ZIcon } from "lucide-react"');
    expect(out).toContain("const a = <ZIcon />");
  });

  it("keeps spread and expression attributes", () => {
    const src = `${imp}\nconst a = (\n  ${icon("XIcon", '\n  className={cn("a", b && "c")}\n  {...props}')}\n)\n`;
    const out = replaceIconPlaceholders(src, "x.tsx");
    expect(out).toContain('<XIcon className={cn("a", b && "c")} {...props} />');
  });

  it("removes the import when there are no usages", () => {
    expect(replaceIconPlaceholders(`${imp}const a = 1\n`, "x.tsx")).toBe("const a = 1\n");
  });

  it("throws naming the file when lucide is missing", () => {
    const src = `${imp}const a = <IconPlaceholder tabler="IconX" />\n`;
    expect(() => replaceIconPlaceholders(src, "ui/foo.tsx")).toThrow(/ui\/foo\.tsx/);
  });
});

describe("convertExamples", () => {
  const src = `import { Example, ExampleWrapper } from "@/components/example"

export default function ButtonExample() {
  return (
    <ExampleWrapper>
      <A />
    </ExampleWrapper>
  )
}

function A() {
  return <Example title="A" />
}

const helper = 1

function B() {
  return null
}

function WithProps({ plan }: { plan: string }) {
  return <p>{plan}</p>
}

async function POST(request: Request) {
  return request
}

function useThing() {
  return 1
}

function Inner() {
  return <p />
}

function Outer() {
  return <Inner />
}

function download(code: string) {
  return code
}
`;

  it("drops the default wrapper and exports every argument-less top-level function", () => {
    const out = convertExamples(src, "x.tsx");
    expect(out).not.toContain("export default");
    expect(out).toContain("export function A() {");
    expect(out).toContain("export function B() {");
    expect(out).not.toContain("export const helper");
    expect(out).toContain("const helper = 1");
  });

  it("keeps a default export that is itself the example", () => {
    const single = `import { Example } from "@/components/example"\n\nexport default function SidebarExample() {\n  const [a] = useState(1)\n  return <div>{a}</div>\n}\n`;
    const out = convertExamples(single, "x.tsx");
    expect(out).toContain("export function SidebarExample() {");
    expect(out).not.toContain("export default");
  });

  it("keeps helpers that take arguments, are async, or are hooks private", () => {
    const out = convertExamples(src, "x.tsx");
    expect(out).toContain("\nfunction WithProps(");
    expect(out).toContain("\nasync function POST(");
    expect(out).toContain("\nfunction useThing(");
    expect(out).toContain("\nfunction download(");
    expect(out).toContain("\nfunction Inner(");
    expect(out).toContain("export function Outer(");
  });

  it("drops the ExampleWrapper import once it is unused", () => {
    expect(convertExamples(src, "x.tsx")).toContain('import { Example } from "@/components/example"');
    const multiline = src.replace("{ Example, ExampleWrapper }", "{\n  Example,\n  ExampleWrapper,\n}");
    expect(convertExamples(multiline, "x.tsx")).toContain('import { Example } from "@/components/example"');
  });

  it("throws when there is no default-export wrapper", () => {
    expect(() => convertExamples("function A() {}\n", "ui/a.examples.tsx")).toThrow(/a\.examples\.tsx/);
  });
});

describe("collectDeps", () => {
  it("returns bare packages, excluding react, react-dom and aliases", () => {
    const src = `
import * as React from "react"
import { createPortal } from "react-dom"
import { Button } from "@/components/ui/button"
import { cva } from "class-variance-authority"
import { Menu } from "@base-ui/react/menu"
import { mergeProps } from "@base-ui/react/merge-props"
import { ptBR } from "react-day-picker/locale"
import { a } from "./local"
`;
    expect(collectDeps(src)).toEqual(["@base-ui/react", "class-variance-authority", "react-day-picker"]);
  });
});
