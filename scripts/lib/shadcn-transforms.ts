const ICON_LIBRARY_ATTRS = new Set(["lucide", "tabler", "hugeicons", "phosphor", "remixicon"]);

/** Point shadcn registry imports at Compfolio's `@/…` aliases. */
export function rewriteImports(src: string): string {
  return src
    .replace(/\bfrom (["'])cn\1/g, 'from "@/lib/utils"')
    .replace(
      /(["'])@\/registry\/bases\/base\/(ui|hooks|lib|components)\/([^"']+)\1/g,
      (match, _q, kind: string, rest: string) => {
        if (kind === "ui") return `"@/components/ui/${rest}"`;
        if (kind === "hooks") return `"@/hooks/${rest}"`;
        if (kind === "lib") return `"@/lib/${rest}"`;
        return rest === "example" ? '"@/components/example"' : match;
      },
    );
}

type Attr = { name: string; text: string; value: string | null };

/** Index just past the `}` matching the `{` at `start`, skipping string and template literals. */
function skipBraces(src: string, start: number): number {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      for (i++; i < src.length && src[i] !== c; i++) if (src[i] === "\\") i++;
    } else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i + 1;
  }
  throw new Error("unbalanced braces in JSX attribute");
}

function parseTag(src: string, from: number): { attrs: Attr[]; end: number } {
  const attrs: Attr[] = [];
  let i = from;
  for (;;) {
    while (/\s/.test(src[i] ?? "")) i++;
    if (src.startsWith("/>", i)) return { attrs, end: i + 2 };
    const start = i;
    if (src[i] === "{") {
      i = skipBraces(src, i);
      attrs.push({ name: "...", text: src.slice(start, i), value: null });
      continue;
    }
    const name = /^[\w:-]+/.exec(src.slice(i))?.[0];
    if (!name) throw new Error(`cannot parse JSX attribute near: ${src.slice(i, i + 40)}`);
    i += name.length;
    let value: string | null = null;
    if (src[i] === "=") {
      i++;
      if (src[i] === '"' || src[i] === "'") {
        const close = src.indexOf(src[i], i + 1);
        value = src.slice(i + 1, close);
        i = close + 1;
      } else i = skipBraces(src, i);
    }
    attrs.push({ name, text: src.slice(start, i), value });
  }
}

const PLACEHOLDER_IMPORT = /^import \{ IconPlaceholder \} from "[^"]*icon-placeholder"[^\n]*\n/m;

/** Swap `<IconPlaceholder lucide="X" … />` for `<X … />` and import the icons from lucide-react. */
export function replaceIconPlaceholders(src: string, file = "<source>"): string {
  const icons = new Set<string>();
  let out = "";
  let cursor = 0;
  const open = /<IconPlaceholder(?=[\s/])/g;
  for (let m = open.exec(src); m; m = open.exec(src)) {
    const { attrs, end } = parseTag(src, m.index + m[0].length);
    const lucide = attrs.find((a) => a.name === "lucide")?.value;
    if (!lucide) throw new Error(`${file}: <IconPlaceholder> without a lucide attribute`);
    icons.add(lucide);
    const kept = attrs.filter((a) => !ICON_LIBRARY_ATTRS.has(a.name)).map((a) => a.text);
    const indent = /[ \t]*$/.exec(src.slice(0, m.index))![0];
    const oneLine = `<${lucide}${kept.map((a) => ` ${a}`).join("")} />`;
    const multiline = kept.some((a) => a.includes("\n")) || indent.length + oneLine.length > 80;
    out +=
      src.slice(cursor, m.index) +
      (multiline
        ? `<${lucide}\n${kept.map((a) => `${indent}  ${a}\n`).join("")}${indent}/>`
        : oneLine);
    cursor = end;
    open.lastIndex = end;
  }
  out += src.slice(cursor);

  const names = [...icons].sort();
  const importLine = names.length ? `import { ${names.join(", ")} } from "lucide-react"\n` : "";
  if (PLACEHOLDER_IMPORT.test(out)) return out.replace(PLACEHOLDER_IMPORT, importLine);
  if (!importLine) return out;
  const firstImport = out.search(/^import /m);
  return firstImport < 0 ? importLine + out : out.slice(0, firstImport) + importLine + out.slice(firstImport);
}

/**
 * Turn an upstream example (default-export page) into named exports, one per example.
 * Only argument-less, non-async, non-hook functions that no other code renders as `<Name />` are
 * exported: those are the demos the docs app can render on their own. Helpers that take props or
 * arguments, or that only make sense inside another example, stay private.
 */
export function convertExamples(src: string, file = "<source>"): string {
  const wrapper = /^export default function \w+\([^)]*\) \{\n[\s\S]*?\n\}\n\n?/m;
  if (!wrapper.test(src)) throw new Error(`${file}: no default-export wrapper found`);
  // The default export normally lays out the named examples below it, so it is dropped. When
  // nothing else is declared, it is itself the example and is kept as a named export.
  const standalone = !/^(?:async )?function \w+/m.test(src);
  const rest = src.replace(wrapper, (block) =>
    standalone ? block.replace(/^export default function/, "export function") : "",
  );
  let out = rest.replace(/^function (?!use[A-Z])(\w+)(\(\s*\))/gm, (match, name: string, params: string) =>
    new RegExp(`<${name}[\\s/>]`).test(rest) ? match : `export function ${name}${params}`,
  );
  if ((out.match(/\bExampleWrapper\b/g) ?? []).length === 1) {
    out = out.replace(/\n[ \t]*ExampleWrapper,(?=\n)|\bExampleWrapper,\s*|,\s*ExampleWrapper\b/, "");
  }
  return out.replace(/\{\n[ \t]*(\w+),\n\} from/g, "{ $1 } from");
}

const EXCLUDED_DEPS = new Set(["react", "react-dom"]);

function packageName(spec: string): string {
  const parts = spec.split("/");
  return spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

/** Bare package names imported by `src` (excluding react, react-dom and `@/…` aliases). */
export function collectDeps(src: string): string[] {
  const deps = new Set<string>();
  for (const m of src.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["']([^"']+)["']/g)) {
    const spec = m[1];
    if (spec.startsWith(".") || spec.startsWith("@/")) continue;
    const pkg = packageName(spec);
    if (!EXCLUDED_DEPS.has(pkg)) deps.add(pkg);
  }
  return [...deps].sort();
}
