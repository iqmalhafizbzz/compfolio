import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { Meta } from "./meta";

/** `sections.json` at the repo root: the user's sidebar sections, in sidebar order (spec §8.2). */
export const SECTIONS_FILE = "sections.json";

export const SectionsSchema = z.object({
  sections: z.array(z.object({ id: z.string(), label: z.string() })),
});

export type Section = z.infer<typeof SectionsSchema>["sections"][number];

/** Sidebar section ids the docs already use for Getting started and the layers. */
export const FIXED_SECTION_IDS = ["getting-started", "system", "ui", "composite"];

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function readSections(root: string): Section[] {
  const file = join(root, SECTIONS_FILE);
  if (!existsSync(file)) return [];
  try {
    return SectionsSchema.parse(JSON.parse(readFileSync(file, "utf8"))).sections;
  } catch (err) {
    const detail = err instanceof z.ZodError ? z.prettifyError(err) : (err as Error).message;
    throw new Error(`Invalid ${SECTIONS_FILE}:\n${detail}`);
  }
}

/** Problems with the sections list, each naming the fix. */
export function checkSections(sections: Section[]): string[] {
  const problems: string[] = [];
  const counts = new Map<string, number>();
  for (const { id } of sections) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const { id, label } of sections) {
    if (!KEBAB.test(id)) {
      const suggestion = id.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "app-shell";
      problems.push(`${SECTIONS_FILE}: section id "${id}" must be kebab-case (lowercase words joined by "-", e.g. "${suggestion}")`);
    } else if (FIXED_SECTION_IDS.includes(id)) {
      problems.push(`${SECTIONS_FILE}: section id "${id}" belongs to a fixed sidebar section (${FIXED_SECTION_IDS.join(", ")}); pick another id`);
    }
    if (label.trim() === "") problems.push(`${SECTIONS_FILE}: section "${id}" needs a label`);
  }
  for (const [id, n] of counts) if (n > 1) problems.push(`${SECTIONS_FILE}: section id "${id}" is used ${n} times; give each section its own id`);
  return problems;
}

/** Problems with a piece's `categories` (its sidebar section), each naming the fix. */
export function checkCategories(meta: Pick<Meta, "name" | "layer" | "categories">, sectionIds: string[]): string[] {
  const { name, layer, categories } = meta;
  if (categories === undefined) return [];
  if (layer !== "composite") {
    return [
      `${name}: "categories" is only for pieces you made (layer "composite"); ${name} is a library piece and stays in its fixed section. Remove "categories" from its meta.json`,
    ];
  }
  if (categories.length > 1) {
    return [`${name}: a piece shows in one section for now, but "categories" lists ${categories.length} (${categories.join(", ")}). Keep one`];
  }
  return categories
    .filter((c) => !sectionIds.includes(c))
    .map(
      (c) =>
        `${name}: category "${c}" is not a section in ${SECTIONS_FILE}. Add { "id": "${c}", "label": "…" } to ${SECTIONS_FILE}` +
        (sectionIds.length > 0 ? `, or use one of: ${sectionIds.join(", ")}` : ""),
    );
}
