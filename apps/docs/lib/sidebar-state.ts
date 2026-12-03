export const SIDEBAR_KEY = "compfolio-sidebar";

/** The fixed sections: Getting started and the layers. */
export type FixedSectionId = "getting-started" | "system" | "ui" | "composite";

/** A fixed section, or a user section's id from sections.json. */
export type SectionId = FixedSectionId | (string & {});

export const SECTION_IDS: FixedSectionId[] = ["getting-started", "system", "ui", "composite"];

/**
 * Which sidebar sections are open: the fixed ones plus `userIds` (user sections, saved under their own id). Every
 * section is open unless the saved data says `false` for it; anything unreadable means all open. Saved ids that are no
 * longer sections are dropped.
 */
export function readOpenSections(raw: string | null, userIds: readonly string[] = []): Record<SectionId, boolean> {
  let saved: unknown = null;
  try {
    saved = JSON.parse(raw ?? "null");
  } catch {
    /* unreadable: use the default */
  }
  const record = saved && typeof saved === "object" && !Array.isArray(saved) ? (saved as Record<string, unknown>) : {};
  const ids = [...SECTION_IDS, ...userIds.filter((id) => !(SECTION_IDS as string[]).includes(id))];
  return Object.fromEntries(ids.map((id) => [id, !(Object.hasOwn(record, id) && record[id] === false)])) as Record<SectionId, boolean>;
}
