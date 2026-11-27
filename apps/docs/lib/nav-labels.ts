/** Sidebar and search share these, so the two never disagree on names. */
export const GETTING_STARTED = [
  { href: "/", label: "Introduction" },
  { href: "/changelog", label: "Changelog" },
  { href: "/rules", label: "Rules" },
] as const;

export const SECTION_LABELS: Record<string, string> = { system: "System", ui: "Components", composite: "Composites" };
