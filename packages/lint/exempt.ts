import { existsSync } from "node:fs";
import { join, relative } from "node:path";
import type { Linter } from "eslint";
import { listPieceDirs, readMeta } from "../../scripts/lib/meta";

/** The rule ids a piece's `lintExempt` may switch off. */
export const EXEMPTABLE_RULES = [
  "compfolio/motion",
  "compfolio/card-border",
  "better-tailwindcss/no-restricted-classes",
  "better-tailwindcss/no-conflicting-classes",
  "better-tailwindcss/no-unknown-classes",
];

/** Rules that are registered a second time for `*.examples.tsx`; exempting the rule exempts both. */
const TWINS: Record<string, string> = { "better-tailwindcss/no-restricted-classes": "better-tailwindcss-examples/no-restricted-classes" };

/**
 * Flat-config entries built from every piece's `meta.json.lintExempt`: each turns exactly one rule off for exactly one file
 * (never the whole piece). Throws, naming the piece and the fix, for an unknown rule or a file the piece does not have.
 */
export function lintExemptions(root: string): Linter.Config[] {
  const out: Linter.Config[] = [];
  for (const dir of listPieceDirs(root)) {
    const piece = relative(root, dir).split("\\").join("/");
    for (const { file, rule } of readMeta(dir).lintExempt) {
      if (!EXEMPTABLE_RULES.includes(rule)) {
        throw new Error(`${piece}/meta.json: lintExempt rule \`${rule}\` is not a known rule. Use one of: ${EXEMPTABLE_RULES.join(", ")}.`);
      }
      if (!existsSync(join(dir, file))) {
        throw new Error(`${piece}/meta.json: lintExempt file \`${file}\` does not exist in the piece. Use a path relative to ${piece}/, or remove the entry.`);
      }
      const rules: Linter.RulesRecord = { [rule]: "off" };
      if (TWINS[rule]) rules[TWINS[rule]] = "off";
      out.push({ files: [`${piece}/${file.split("\\").join("/")}`], rules });
    }
  }
  return out;
}
