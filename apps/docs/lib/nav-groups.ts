/** One sidebar group: a fixed layer group (`id` is the layer) or a user section from sections.json (`id` is the section id). */
export type NavGroup = {
  id: string;
  layer: string;
  label: string;
  items: { name: string; title: string; status: string }[];
};

export type NavInput = { name: string; title: string; status: string; layer: "system" | "ui" | "composite"; categories?: string[] };

const byName = (a: NavInput, b: NavInput) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/**
 * Sidebar groups in order: System, UI, each user section in file order, then Composites for pieces you made with no
 * (known) section. Empty groups are left out. Only composite pieces carry a section; categories elsewhere are ignored.
 */
export function buildNav(pieces: NavInput[], sections: { id: string; label: string }[]): NavGroup[] {
  const known = new Set(sections.map((s) => s.id));
  const sectionOf = (p: NavInput) => (p.layer === "composite" && p.categories?.[0] && known.has(p.categories[0]) ? p.categories[0] : null);
  const group = (id: string, layer: string, label: string, match: (p: NavInput) => boolean): NavGroup => ({
    id,
    layer,
    label,
    items: pieces.filter(match).sort(byName).map(({ name, title, status }) => ({ name, title, status })),
  });
  return [
    group("system", "system", "System", (p) => p.layer === "system"),
    group("ui", "ui", "UI", (p) => p.layer === "ui"),
    ...sections.map((s) => group(s.id, "composite", s.label, (p) => sectionOf(p) === s.id)),
    group("composite", "composite", "Composites", (p) => p.layer === "composite" && sectionOf(p) === null),
  ].filter((g) => g.items.length > 0);
}
