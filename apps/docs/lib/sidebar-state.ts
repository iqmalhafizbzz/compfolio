export const SIDEBAR_KEY = "compfolio-sidebar";

export type SectionId = "getting-started" | "system" | "ui" | "composite";

export const SECTION_IDS: SectionId[] = ["getting-started", "system", "ui", "composite"];

/** Which sidebar sections are open. Every section is open unless the saved data says `false` for it; anything unreadable means all open. */
export function readOpenSections(raw: string | null): Record<SectionId, boolean> {
  let saved: unknown = null;
  try {
    saved = JSON.parse(raw ?? "null");
  } catch {
    /* unreadable: use the default */
  }
  const record = saved && typeof saved === "object" && !Array.isArray(saved) ? (saved as Record<string, unknown>) : {};
  return Object.fromEntries(SECTION_IDS.map((id) => [id, record[id] !== false])) as Record<SectionId, boolean>;
}
