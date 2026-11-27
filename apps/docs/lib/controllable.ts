import type { PropDoc } from "./generated/props";

/** Props the Playground can drive: string-literal unions (Select), booleans (Switch) and strings (Input). */
export const controllable = (p: PropDoc) => p.options !== null || p.type === "boolean" || p.type === "string";

/** A self-closing JSX tag with only the props whose value differs from its default. */
export function playgroundCode(componentName: string, values: Record<string, unknown>, defaults: Record<string, unknown>): string {
  const attrs: string[] = [];
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === "" || value === defaults[key]) continue;
    if (typeof value === "boolean") attrs.push(value ? key : `${key}={false}`);
    else {
      const text = String(value);
      attrs.push(/["&{]/.test(text) ? `${key}={${JSON.stringify(text)}}` : `${key}="${text}"`);
    }
  }
  return `<${componentName}${attrs.map((a) => ` ${a}`).join("")} />`;
}
