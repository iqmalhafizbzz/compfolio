export type ElementInfo = { slot: string | null; hooks: { hook: string; classes: string[] }[] };

/** The `cn-*` hooks on an element's class list, each with the token classes the style file gives it. */
export function describeElement(className: string, slot: string | null, map: Record<string, string>): ElementInfo {
  const hooks = className
    .split(/\s+/)
    .filter((c) => c.startsWith("cn-"))
    .map((hook) => ({ hook, classes: (map[hook] ?? "").split(/\s+/).filter(Boolean) }));
  return { slot, hooks };
}
