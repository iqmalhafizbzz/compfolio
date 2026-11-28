import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  Node,
  Project,
  SyntaxKind,
  type FunctionDeclaration,
  type ObjectLiteralExpression,
  type SourceFile,
  type TypeNode,
} from "ts-morph";
import { listPieceDirs, readMeta } from "./lib/meta";

export const PROPS_PATH = "apps/docs/lib/generated/props.ts";
export const COMPONENT_INDEX_PATH = "apps/docs/lib/component-index.ts";
/** Path from the generated index (`apps/docs/lib`) back to the repo root. */
const TO_ROOT = "../../../";

export type PropDoc = { name: string; type: string; required: boolean; defaultValue: string | null; options: string[] | null };
export type Inherits = { kind: "element" | "base-ui"; name: string };
export type ComponentDoc = {
  /** The piece's main export, e.g. `Button`. */
  component: string;
  /** What the rest of the props come from: a DOM element, a Base UI part, or unknown. */
  inherits: Inherits | null;
  /** False when the main export cannot render standalone (the file also exports `<Component>Provider`). */
  playground: boolean;
  props: PropDoc[];
};

/** `dropdown-menu` -> `DropdownMenu`. */
export const pascal = (name: string) =>
  name
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");

const unquote = (s: string) => s.replace(/^["'`](.*)["'`]$/s, "$1");

/** Members of a `{ ... }` type literal or interface, as own props. */
function membersToProps(members: Node[], defaults: Map<string, string>): PropDoc[] {
  const out: PropDoc[] = [];
  for (const m of members) {
    if (!Node.isPropertySignature(m)) continue;
    const typeNode = m.getTypeNode();
    const type = typeNode?.getText() ?? "unknown";
    out.push({
      name: m.getName(),
      type,
      required: !m.hasQuestionToken(),
      defaultValue: defaults.get(m.getName()) ?? null,
      options: typeNode ? unionLiterals(typeNode) : null,
    });
  }
  return out;
}

/** String-literal union members, or null if the type is not purely a union of string literals. */
function unionLiterals(node: TypeNode): string[] | null {
  const parts = Node.isUnionTypeNode(node) ? node.getTypeNodes() : [node];
  const values: string[] = [];
  for (const p of parts) {
    if (!Node.isLiteralTypeNode(p)) return null;
    const lit = p.getLiteral();
    if (!Node.isStringLiteral(lit)) return null;
    values.push(lit.getLiteralText());
  }
  return values.length > 1 ? values : null;
}

function objectProp(obj: ObjectLiteralExpression, name: string): Node | undefined {
  const p = obj.getProperty(name);
  return p && Node.isPropertyAssignment(p) ? p.getInitializer() : undefined;
}

/** Variant props of a local `cva(...)` call, in declaration order. */
function cvaProps(file: SourceFile, varName: string): PropDoc[] {
  const decl = file.getVariableDeclaration(varName);
  const call = decl?.getInitializer();
  if (!call || !Node.isCallExpression(call) || call.getExpression().getText() !== "cva") return [];
  const config = call.getArguments()[1];
  if (!config || !Node.isObjectLiteralExpression(config)) return [];
  const variants = objectProp(config, "variants");
  if (!variants || !Node.isObjectLiteralExpression(variants)) return [];
  const defaults = objectProp(config, "defaultVariants");
  const out: PropDoc[] = [];
  for (const p of variants.getProperties()) {
    if (!Node.isPropertyAssignment(p)) continue;
    const init = p.getInitializer();
    if (!init || !Node.isObjectLiteralExpression(init)) continue;
    const name = unquote(p.getNameNode().getText());
    const options = init.getProperties().flatMap((o) => (Node.isPropertyAssignment(o) ? [unquote(o.getNameNode().getText())] : []));
    let def: string | null = null;
    if (defaults && Node.isObjectLiteralExpression(defaults)) {
      const d = objectProp(defaults, name) ?? defaults.getProperty(name)?.asKind(SyntaxKind.PropertyAssignment)?.getInitializer();
      if (d) def = unquote(d.getText());
    }
    const isBool = options.length === 2 && options.includes("true") && options.includes("false");
    out.push({
      name,
      type: isBool ? "boolean" : options.map((o) => JSON.stringify(o)).join(" | "),
      required: false,
      defaultValue: def,
      options: isBool ? null : options,
    });
  }
  return out;
}

function findFunction(file: SourceFile, name: string) {
  const fn = file.getFunction(name);
  if (fn) return fn;
  const init = file.getVariableDeclaration(name)?.getInitializer();
  return init && (Node.isArrowFunction(init) || Node.isFunctionExpression(init)) ? init : undefined;
}

/** Default values from the destructured first parameter (`size = "default"`). */
function paramDefaults(fn: NonNullable<ReturnType<typeof findFunction>>): Map<string, string> {
  const out = new Map<string, string>();
  const pattern = fn.getParameters()[0]?.getNameNode();
  if (pattern && Node.isObjectBindingPattern(pattern)) {
    for (const el of pattern.getElements()) {
      const init = el.getInitializer();
      if (init) out.set(el.getPropertyNameNode()?.getText() ?? el.getName(), unquote(init.getText()));
    }
  }
  return out;
}

/** Where an inherited type comes from: `React.ComponentProps<"div">` -> element div; `AlertDialogPrimitive.Root.Props` -> Base UI AlertDialog.Root. */
function inheritedFrom(node: TypeNode, file: SourceFile): Inherits | null {
  if (!Node.isTypeReference(node)) return null;
  const typeName = node.getTypeName().getText();
  const arg = node.getTypeArguments()[0];
  if (/ComponentProps$/.test(typeName) && arg && Node.isLiteralTypeNode(arg)) return { kind: "element", name: unquote(arg.getText()) };
  const root = typeName.split(".")[0];
  let imported: string | null = null;
  for (const imp of file.getImportDeclarations()) {
    if (!imp.getModuleSpecifierValue().startsWith("@base-ui/react/")) continue;
    if (imp.getNamespaceImport()?.getText() === root) imported = root;
    for (const n of imp.getNamedImports()) {
      if ((n.getAliasNode()?.getText() ?? n.getName()) === root) imported = n.getName();
    }
  }
  if (imported === null) return null;
  const [, ...rest] = typeName.split(".").filter((seg) => seg !== "Props");
  // Use the imported Base UI name when it was aliased (`Dialog as SheetPrimitive`); otherwise strip the `Primitive` suffix.
  const first = imported === root ? root.replace(/Primitive$/, "") : imported;
  return { kind: "base-ui", name: [first, ...rest].join(".") };
}

type Collected = { props: PropDoc[]; inherits: Inherits | null };

function collect(node: TypeNode, file: SourceFile, defaults: Map<string, string>, into: Collected, seen = new Set<string>()) {
  if (Node.isIntersectionTypeNode(node)) {
    for (const t of node.getTypeNodes()) collect(t, file, defaults, into, seen);
  } else if (Node.isParenthesizedTypeNode(node)) {
    collect(node.getTypeNode(), file, defaults, into, seen);
  } else if (Node.isTypeLiteral(node)) {
    into.props.push(...membersToProps(node.getMembers(), defaults));
  } else if (Node.isTypeReference(node)) {
    const name = node.getTypeName().getText();
    const arg = node.getTypeArguments()[0];
    if (name.endsWith("VariantProps") && arg && Node.isTypeQuery(arg)) {
      into.props.push(...cvaProps(file, arg.getExprName().getText()));
      return;
    }
    const alias = file.getTypeAlias(name);
    const iface = file.getInterface(name);
    if (!seen.has(name) && alias) {
      seen.add(name);
      const t = alias.getTypeNode();
      if (t) collect(t, file, defaults, into, seen);
    } else if (!seen.has(name) && iface) {
      seen.add(name);
      into.props.push(...membersToProps(iface.getMembers(), defaults));
    } else {
      into.inherits ??= inheritedFrom(node, file);
    }
  }
}

let shared: Project | undefined;
/** One AST-only project reused across files; it is the project setup that costs time, not parsing. */
const project = () => (shared ??= new Project({ useInMemoryFileSystem: true, skipAddingFilesFromTsConfig: true }));

/** Own declared props plus cva variants of `component`, from source text only (no type resolution). */
export function extractComponentProps(source: string, fileName: string, component: string): ComponentDoc | null {
  const file = project().createSourceFile(fileName, source, { overwrite: true });
  // A type that shares the name (`FluidHover` in a hook piece) is not a component.
  const value = (file.getExportedDeclarations().get(component) ?? []).some(
    (d) => !Node.isTypeAliasDeclaration(d) && !Node.isInterfaceDeclaration(d),
  );
  if (!value) return null;
  const fn = findFunction(file, component);
  const typeNode = (fn as FunctionDeclaration | undefined)?.getParameters()[0]?.getTypeNode();
  const collected: Collected = { props: [], inherits: null };
  if (fn && typeNode) collect(typeNode, file, paramDefaults(fn), collected);
  // A prop declared twice (own + variant) keeps its first declaration.
  const props = collected.props.filter((p, i, all) => all.findIndex((q) => q.name === p.name) === i);
  const playground = !file.getExportedDeclarations().has(`${component}Provider`);
  return { component, inherits: collected.inherits, playground, props };
}

/** Per piece: its main export's prop docs, or null when `<name>.tsx` does not export the PascalCase name. */
export function buildProps(root: string): Record<string, ComponentDoc | null> {
  const out: Record<string, ComponentDoc | null> = {};
  for (const dir of listPieceDirs(root)) {
    const { name } = readMeta(dir);
    const file = resolve(dir, `${name}.tsx`);
    out[name] = existsSync(file) ? extractComponentProps(readFileSync(file, "utf8"), file, pascal(name)) : null;
  }
  return out;
}

const TYPES = `export type PropDoc = {
  name: string
  type: string
  required: boolean
  defaultValue: string | null
  options: string[] | null
}

export type Inherits = { kind: "element" | "base-ui"; name: string }

export type ComponentDoc = {
  component: string
  inherits: Inherits | null
  playground: boolean
  props: PropDoc[]
}
`;

export function genProps(all: Record<string, ComponentDoc | null>): string {
  return [
    "// Generated by scripts/gen-props.ts. Do not edit.",
    "",
    TYPES,
    `export const props: Record<string, ComponentDoc | null> = ${JSON.stringify(all, null, 2)}`,
    "",
  ].join("\n");
}

/** Lazy loaders for each piece's main export, for pieces that have one. */
export function genComponentIndex(all: Record<string, ComponentDoc | null>, root: string): string {
  const dirs = new Map(listPieceDirs(root).map((abs) => [readMeta(abs).name, relative(root, abs).split("\\").join("/")]));
  const rows = Object.keys(all)
    .filter((n) => all[n])
    .sort((a, b) => a.localeCompare(b))
    .map(
      (n) =>
        `  ${JSON.stringify(n)}: () => import(${JSON.stringify(`${TO_ROOT}${dirs.get(n)}/${n}`)}).then((m) => ({ default: m.${all[n]!.component} as ComponentType<any> })),`,
    );
  return [
    "// Generated by scripts/gen-props.ts. Do not edit.",
    'import type { ComponentType } from "react"',
    "",
    "export const componentIndex: Record<string, () => Promise<{ default: ComponentType<any> }>> = {",
    ...rows,
    "}",
    "",
  ].join("\n");
}

function main() {
  const root = resolve(fileURLToPath(import.meta.url), "../..");
  const started = Date.now();
  const all = buildProps(root);
  for (const [path, text] of [
    [PROPS_PATH, genProps(all)],
    [COMPONENT_INDEX_PATH, genComponentIndex(all, root)],
  ]) {
    const out = resolve(root, path);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, text);
  }
  const withProps = Object.values(all).filter(Boolean).length;
  console.log(`${PROPS_PATH}: ${withProps}/${Object.keys(all).length} pieces with a main export (${Date.now() - started}ms)`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
