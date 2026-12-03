/** Sidebar and search share these, so the two never disagree on names. */
export const GETTING_STARTED = [
  { href: "/", label: "Introduction" },
  { href: "/changelog", label: "Changelog" },
  { href: "/rules", label: "Rules" },
] as const;

export const SECTION_LABELS: Record<string, string> = { system: "System", ui: "Components", composite: "Composites" };

/** A sidebar or search group's heading: the fixed layer groups use `SECTION_LABELS`; user sections use their own label. */
export function groupLabel(group: { id: string; layer: string; label: string }): string {
  return group.id === group.layer && Object.hasOwn(SECTION_LABELS, group.layer) ? SECTION_LABELS[group.layer] : group.label;
}
