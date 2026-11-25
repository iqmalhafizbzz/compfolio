import type { Rule } from "eslint";

const TIERS = "`spring.fast`, `spring.moderate` or `spring.slow` (from `@/lib/springs`, e.g. `transition={spring.fast}`, or `spring.slow.exit` when leaving)";
const CLASS_FNS = new Set(["cn", "clsx", "cva", "twMerge"]);
/** Transition keys that describe the motion itself; `delay` and friends are fine next to a spring tier. */
const CURVE_KEYS = new Set(["duration", "ease", "type", "bounce", "stiffness", "damping", "mass"]);

type Node = Rule.Node;
type AnyNode = { type: string; range?: [number, number]; [key: string]: unknown };

function keyName(prop: { key: AnyNode; computed?: boolean }): string | undefined {
  if (prop.computed) return undefined;
  if (prop.key.type === "Identifier") return prop.key.name as string;
  if (prop.key.type === "Literal") return String(prop.key.value);
  return undefined;
}

const TS_WRAPPERS = new Set(["TSAsExpression", "TSSatisfiesExpression", "TSNonNullExpression"]);

const isEaseIn = (v: AnyNode) => v.type === "Literal" && (v.value === "easeIn" || v.value === "ease-in");

export const motion: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      customTransition: `Hand-written transition \`{{what}}\`. Use ${TIERS}. Spread a tier to add \`delay\`; \`{ duration: 0 }\` is the only allowed snap.`,
      easeIn: `Never use ease-in. Use ${TIERS}; for a custom curve elsewhere use ease-out.`,
      easeInClass: `\`ease-in\` is banned. Use ${TIERS} for movement, or \`ease-out\` in a CSS transition.`,
      transitionAll: `\`transition-all\` is banned. Name the property (\`transition-colors\`, \`transition-opacity\`, \`transition-transform\`) or animate with ${TIERS}.`,
    },
  },
  create(context) {
    const reported = new Set<string>();
    const report = (node: AnyNode, messageId: string, data?: Record<string, string>) => {
      const id = `${node.range?.join("-")}:${messageId}`; // the same string can be reached by `className` and `cn(...)`
      if (reported.has(id)) return;
      reported.add(id);
      context.report({ node: node as unknown as Node, messageId, data });
    };
    const keys = context.sourceCode.visitorKeys;

    function checkObject(obj: AnyNode & { properties: AnyNode[] }) {
      for (const prop of obj.properties) {
        if (prop.type !== "Property") continue; // spreads (`...spring.fast`) are fine
        const name = keyName(prop as never);
        if (!name) continue;
        const value = prop.value as AnyNode;
        if (name === "ease" && isEaseIn(value)) continue; // reported by the ease-in check
        if (!CURVE_KEYS.has(name)) continue;
        if (name === "duration" && value.type === "Literal" && value.value === 0) continue; // explicit snap
        report(prop, "customTransition", { what: name });
      }
    }

    function checkTransition(expr: AnyNode | null | undefined) {
      if (!expr) return;
      if (TS_WRAPPERS.has(expr.type)) return checkTransition(expr.expression as AnyNode); // `{…} as T`, `{…} satisfies T`, `{…}!`
      if (expr.type === "ObjectExpression") checkObject(expr as never);
      else if (expr.type === "ConditionalExpression") {
        checkTransition(expr.consequent as AnyNode);
        checkTransition(expr.alternate as AnyNode);
      } else if (expr.type === "LogicalExpression") {
        checkTransition(expr.right as AnyNode);
      }
    }

    function* classIds(text: string) {
      for (const raw of text.split(/\s+/)) {
        const token = raw.slice(raw.lastIndexOf(":") + 1).replace(/^!/, "").replace(/!$/, "");
        if (token === "ease-in") yield "easeInClass";
        if (token === "transition-all") yield "transitionAll";
      }
    }

    /** Check every plain string (and expression-free template) beneath `node`. */
    function walkStrings(node: AnyNode | null | undefined) {
      if (!node || typeof node.type !== "string") return;
      if (node.type === "Literal" && typeof node.value === "string") {
        for (const id of classIds(node.value)) report(node, id);
        return;
      }
      if (node.type === "TemplateLiteral") {
        for (const q of node.quasis as AnyNode[]) {
          for (const id of classIds(String((q.value as { cooked?: string }).cooked ?? ""))) report(q, id);
        }
      }
      for (const key of keys[node.type] ?? []) {
        const child = node[key] as AnyNode | AnyNode[] | null | undefined;
        if (Array.isArray(child)) child.forEach((c) => walkStrings(c));
        else walkStrings(child);
      }
    }

    return {
      JSXAttribute(node: AnyNode) {
        const attr = node.name as AnyNode;
        const name = attr.type === "JSXIdentifier" ? (attr.name as string) : undefined;
        if (name === "transition") {
          const v = node.value as AnyNode | null;
          if (v?.type === "JSXExpressionContainer") checkTransition(v.expression as AnyNode);
        } else if (name === "className") {
          walkStrings(node.value as AnyNode | null);
        }
      },
      Property(node) {
        const name = keyName(node as never);
        if (name === "transition") checkTransition(node.value as AnyNode);
        else if (name === "ease" && isEaseIn(node.value as AnyNode)) report(node as never, "easeIn");
      },
      CallExpression(node) {
        if (node.callee.type === "Identifier" && CLASS_FNS.has(node.callee.name)) {
          node.arguments.forEach((a) => walkStrings(a as AnyNode));
        }
      },
    };
  },
};
