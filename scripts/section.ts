import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listPieceDirs, readMeta } from "./lib/meta";
import { checkCategories, checkSections, readSections, SECTIONS_FILE, type Section } from "./lib/sections";

/**
 * `pnpm section add|rename|remove|move` (spec §8.2). The commands are pure functions of a repo
 * root: each edits `sections.json` or one piece's `meta.json` and refuses with the same messages
 * `pnpm check` gives. `main` then runs `pnpm gen` so the docs data and registry follow.
 */

function writeSections(root: string, sections: Section[]) {
  const problems = checkSections(sections);
  if (problems.length > 0) throw new Error(problems.join("\n"));
  // Same hand-formatted shape as the committed file: one section per line.
  const text =
    sections.length === 0
      ? '{ "sections": [] }\n'
      : `{\n  "sections": [\n${sections.map((s) => `    { "id": ${JSON.stringify(s.id)}, "label": ${JSON.stringify(s.label)} }`).join(",\n")}\n  ]\n}\n`;
  writeFileSync(join(root, SECTIONS_FILE), text);
}

function requireSection(sections: Section[], id: string): number {
  const index = sections.findIndex((s) => s.id === id);
  if (index === -1) {
    const known = sections.length > 0 ? `; sections are: ${sections.map((s) => s.id).join(", ")}` : `; ${SECTIONS_FILE} has none yet`;
    throw new Error(`no section "${id}"${known}`);
  }
  return index;
}

/** Every piece's name and the section(s) it points at. */
function piecesIn(root: string) {
  return listPieceDirs(root).map((dir) => ({ dir, meta: readMeta(dir) }));
}

export function addSection(root: string, id: string, label: string) {
  writeSections(root, [...readSections(root), { id, label }]);
}

export function renameSection(root: string, id: string, label: string) {
  const sections = readSections(root);
  const index = requireSection(sections, id);
  writeSections(root, sections.map((s, i) => (i === index ? { id, label } : s)));
}

export function removeSection(root: string, id: string) {
  const sections = readSections(root);
  requireSection(sections, id);
  const users = piecesIn(root).filter(({ meta }) => meta.categories?.includes(id));
  if (users.length > 0) {
    throw new Error(`section "${id}" is still used by: ${users.map(({ meta }) => meta.name).join(", ")}. Move them to another section (or "none") first`);
  }
  writeSections(root, sections.filter((s) => s.id !== id));
}

const CATEGORIES_VALUE = /"categories"\s*:\s*\[[^\]]*\]/;
const CATEGORIES_KEY = /"categories"\s*:/g;

/** Edit the text of a meta.json, touching only the top-level `categories` entry. */
export function setCategoriesText(text: string, category: string | null): string {
  const present = CATEGORIES_VALUE.test(text);
  if (category !== null) {
    const value = `["${category}"]`;
    if (present) return text.replace(CATEGORIES_VALUE, `"categories": ${value}`);
    const end = text.match(/\n\}\s*$/);
    if (!end || end.index === undefined) throw new Error("meta.json does not end with a closing brace on its own line");
    return `${text.slice(0, end.index)},\n  "categories": ${value}${text.slice(end.index)}`;
  }
  if (!present) return text;
  const withoutLast = text.replace(new RegExp(`,\\n {2}${CATEGORIES_VALUE.source}(?=\\n\\})`), "");
  if (withoutLast !== text) return withoutLast;
  return text.replace(new RegExp(`\\n {2}${CATEGORIES_VALUE.source},(?=\\n)`), "");
}

export function moveToSection(root: string, piece: string, target: string) {
  const found = piecesIn(root).find(({ meta }) => meta.name === piece);
  if (!found) throw new Error(`no piece named "${piece}"`);
  if (found.meta.layer !== "composite") {
    throw new Error(`${piece} is a library piece (layer "${found.meta.layer}"); System and Components pieces can't move to a user section, they stay in their fixed sidebar section`);
  }
  const category = target === "none" ? null : target;
  const problems = checkCategories({ name: piece, layer: found.meta.layer, categories: category === null ? [] : [category] }, readSections(root).map((s) => s.id));
  if (problems.length > 0) throw new Error(problems.join("\n"));
  const file = join(found.dir, "meta.json");
  const before = readFileSync(file, "utf8");
  if ((before.match(CATEGORIES_KEY) ?? []).length > 1) {
    throw new Error(`could not edit ${file}: it holds more than one "categories" key; edit it by hand`);
  }
  const after = setCategoriesText(before, category);
  // Nothing but `categories` may differ from what was there.
  const { categories: _was, ...was } = JSON.parse(before);
  const { categories: now, ...rest } = JSON.parse(after);
  if (JSON.stringify(was) !== JSON.stringify(rest) || JSON.stringify(now ?? null) !== JSON.stringify(category === null ? null : [category])) {
    throw new Error(`could not edit ${file} without changing anything but "categories"; edit it by hand`);
  }
  writeFileSync(file, after);
}

const USAGE = `Usage:
  pnpm section add <id> <label>
  pnpm section rename <id> <label>
  pnpm section remove <id>
  pnpm section move <piece> <id|none>`;

export function main(argv: string[], root = resolve(fileURLToPath(import.meta.url), "../.."), gen: () => void = () => void execFileSync("pnpm", ["gen"], { cwd: root, stdio: "inherit" })) {
  const [command, a, b] = argv;
  try {
    if (command === "add" && a && b) addSection(root, a, b);
    else if (command === "rename" && a && b) renameSection(root, a, b);
    else if (command === "remove" && a && !b) removeSection(root, a);
    else if (command === "move" && a && b) moveToSection(root, a, b);
    else {
      console.error(USAGE);
      process.exitCode = 1;
      return;
    }
  } catch (err) {
    console.error((err as Error).message);
    process.exitCode = 1;
    return;
  }
  try {
    gen();
  } catch {
    console.error("saved; `pnpm gen` failed — fix the error above and re-run `pnpm gen`");
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
