import type { Rule } from "eslint";

type Node = Rule.Node;
type AnyNode = { type: string; range?: [number, number]; [key: string]: unknown };

/** Utilities that are not an edge: zero widths, transparent/hidden, line styles, and the table-border helpers. */
const NOT_AN_EDGE = "0|none|transparent|hidden|solid|dashed|dotted|double|spacing|collapse|separate";
/** `border`, `border-2`, `border-x`, `border-border`, `border-[3px]` (width or colour); `ring`, `ring-1`, `ring-[3px]`, `inset-ring` (width). Variants and `!` allowed. */
const EDGE = new RegExp(
  String.raw`^(?:[^:\s]+:)*!?(?:border(?:-[xytblrse])?(?:-(?:(?!0+(?:/|!|$))\d+|\[(?!0+(?:px|rem|em)?\])[^\]]+\]|(?![xytblrse]-0+(?:[/!]|$))(?!(?:${NOT_AN_EDGE})(?:[/!-]|$))[a-z][\w-]*)(?:/[\w.\[\]%-]+)?)?|(?:inset-)?ring(?:-[1-9]\d*|-\[\d[^\]]*\])?)!?$`,
);
/** Variants that make a ring a state indicator (focus, hover, ...), which interactive cards need. */
const STATE_VARIANT = /^(?:[\w-]*focus[\w-]*|hover|active|visited|disabled|data-|aria-|group-|peer-|has-)/;
const isRing = (cls: string) => /(?:^|:)!?(?:inset-)?ring(?:-|!|$)/.test(cls);
const isStateRing = (cls: string) => isRing(cls) && cls.split(":").slice(0, -1).some((v) => STATE_VARIANT.test(v));
// Built from parts: the shadcn CLI strips literal `cn-*` hook names from shipped files.
const CARD_HOOK = ["cn", "card"].join("-");
const CLASS_FNS = new Set(["cn", "clsx", "cva", "twMerge"]);

/** The card piece's module (`./card`, `@/ui/card/card`, `@/components/ui/card`): the last path segment is `card`. */
const isCardModule = (source: string) => /(?:^|\/)card$/.test(source);

/**
 * Card already has its edge (spec §6.6): a static border or ring edge added to a `<Card>` (or an element carrying the card hook class) doubles it.
 * Edge-removing classes (`border-0`, `border-t-0`) and state rings (`focus-visible:ring-1`, `hover:`, `data-*:`) are fine.
 *
 * Known limits (a syntactic check, not a type-aware one): classes inside `cva` variant objects and unquoted object keys are not
 * seen; `import * as` / default imports and a re-exported or aliased card barrel are not tracked; a local that shadows the
 * `Card` import is still treated as the card; classes passed through a variable (`className={styles}`) are not read.
 */
export const cardBorder: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      doubleEdge: "Card already has its edge (§6.6) — remove the border (`{{cls}}`).",
    },
  },
  create(context) {
    const cardNames = new Set<string>(); // local names `Card` is imported under from the card piece
    const keys = context.sourceCode.visitorKeys;

    function collect(node: AnyNode | null | undefined, out: { text: string; node: AnyNode }[]) {
      if (!node || typeof node.type !== "string") return;
      if (node.type === "Literal" && typeof node.value === "string") {
        out.push({ text: node.value, node });
        return;
      }
      if (node.type === "TemplateLiteral") {
        for (const q of node.quasis as AnyNode[]) out.push({ text: String((q.value as { cooked?: string }).cooked ?? ""), node: q });
      }
      if (node.type === "CallExpression") {
        const callee = node.callee as AnyNode;
        if (!(callee.type === "Identifier" && CLASS_FNS.has(callee.name as string))) return; // only class helpers carry classes
        (node.arguments as AnyNode[]).forEach((a) => collect(a, out));
        return;
      }
      for (const key of keys[node.type] ?? []) {
        const child = node[key] as AnyNode | AnyNode[] | null | undefined;
        if (Array.isArray(child)) child.forEach((c) => collect(c, out));
        else collect(child, out);
      }
    }

    return {
      ImportDeclaration(node) {
        if (!isCardModule(String(node.source.value))) return;
        for (const spec of node.specifiers) {
          if (spec.type === "ImportSpecifier" && (spec.imported as unknown as AnyNode).name === "Card") cardNames.add(spec.local.name);
        }
      },
      JSXOpeningElement(node: AnyNode) {
        const name = node.name as AnyNode;
        const attr = (node.attributes as AnyNode[]).find(
          (a) => a.type === "JSXAttribute" && (a.name as AnyNode).type === "JSXIdentifier" && (a.name as AnyNode).name === "className",
        );
        if (!attr) return;
        const strings: { text: string; node: AnyNode }[] = [];
        collect(attr.value as AnyNode | null, strings);
        const isCard = name.type === "JSXIdentifier" && cardNames.has(name.name as string);
        const hasHook = strings.some((s) => s.text.split(/\s+/).some((c) => c.replace(/^!/, "").replace(/!$/, "") === CARD_HOOK));
        if (!isCard && !hasHook) return;
        const seen = new Set<string>();
        for (const { text, node: at } of strings) {
          for (const cls of text.split(/\s+/)) {
            if (!cls || !EDGE.test(cls) || isStateRing(cls)) continue;
            const id = `${at.range?.join("-")}:${cls}`;
            if (seen.has(id)) continue;
            seen.add(id);
            context.report({ node: at as unknown as Node, messageId: "doubleEdge", data: { cls } });
          }
        }
      },
    };
  },
};
