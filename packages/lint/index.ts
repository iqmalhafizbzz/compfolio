import js from "@eslint/js";
import boundaries from "eslint-plugin-boundaries";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";
import type { Linter } from "eslint";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import betterTailwind from "eslint-plugin-better-tailwindcss";
import { tailwindPlugin } from "./tailwind";
import { classRules, surfaceClassRule, toRestrict, type ClassRule } from "./class-rules";
import { motion } from "./rules/motion";
import { cardBorder } from "./rules/card-border";
import { lintExemptions } from "./exempt";
import { lintScope } from "./scope";

export { lintScope } from "./scope";
export type { LintScope } from "./scope";
export { classRules, surfaceClassRule } from "./class-rules";
export { motion } from "./rules/motion";
export { cardBorder } from "./rules/card-border";
export { lintExemptions, EXEMPTABLE_RULES } from "./exempt";
export { consumerConfig } from "./consumer";
/** The plugins the config composes, so the docs can list their rule sets by name. */
export { jsxA11y, reactHooks };
export type { ConsumerOptions } from "./consumer";

const SOURCE = ["**/*.{ts,tsx,js,jsx,mjs,cjs}"];

/** Turn every rule a config sets into a warning (stock pieces are not yet personalised). */
function asWarnings(configs: Linter.Config[]): Linter.Config {
  const levels = new Map<string, boolean>(); // later configs win, so a rule switched off stays off
  for (const config of configs) {
    for (const [name, entry] of Object.entries(config.rules ?? {})) {
      const level = Array.isArray(entry) ? entry[0] : entry;
      levels.set(name, !(level === "off" || level === 0));
    }
  }
  const rules: Linter.RulesRecord = {};
  for (const [name, on] of levels) if (on) rules[name] = "warn";
  return { rules };
}

/**
 * The shared Compfolio ESLint config. Strictness follows each piece's `meta.json.status`:
 * `stock` pieces report warnings, everything else reports errors.
 */
export function compfolioConfig(root: string): Linter.Config[] {
  const scope = lintScope(root);
  const base = [
    { ...js.configs.recommended, files: SOURCE },
    ...(tseslint.configs.recommended as Linter.Config[]).map((c) => ({ ...c, files: c.files ?? SOURCE })),
    { ...reactHooks.configs.flat.recommended, files: SOURCE },
    { ...jsxA11y.flatConfigs.recommended, files: SOURCE },
  ] as Linter.Config[];
  // Rule options shared by every status, added to `base` so the stock block also sees them.
  base.push({
    files: SOURCE,
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true }],
    },
  });

  const tailwind = (restrict: ClassRule[]): Linter.Config => ({
    ...tailwindPlugin(SOURCE, fileURLToPath(new URL(".", import.meta.url)), join(root, "apps/docs/app/globals.css")),
    rules: {
      // `cn-*` hook classes are defined by the generated `style.css`, which the plugin does not index; `style-*:` are stock shadcn style variants;
      // `reveal-*` are the reveal piece's plain CSS classes, not Tailwind utilities, so the plugin does not know them.
      "better-tailwindcss/no-unknown-classes": ["warn", { ignore: ["^cn-", "^style-", "^reveal-"] }],
      "better-tailwindcss/no-conflicting-classes": "warn",
      ...(restrict.length ? { "better-tailwindcss/no-restricted-classes": ["error", { restrict: toRestrict(restrict) }] } : {}),
    },
  });
  // Class rules: pieces and composites get the full set; `ui/` also forbids hard-coded surfaces.
  // Drop shadows are the surfaces piece's own business, so it alone may write them.
  const shadows = (r: ClassRule) => r.pattern.includes("shadow-(?:");
  const classBlocks: Linter.Config[] = [
    { ...tailwind(classRules), files: ["system/**", "composites/**"] },
    { ...tailwind(classRules.filter((r) => !shadows(r))), files: ["system/surfaces/**"] },
    { ...tailwind([...classRules, surfaceClassRule]), files: ["ui/**"] },
    { ...tailwind([]), files: ["apps/docs/**"] },
  ];
  // Demo scaffolding (`*.examples.tsx`) of authored pieces: scale/size rules warn, colour/surface rules stay errors.
  // The same plugin is registered a second time so one file can carry the rule at two severities.
  const examples = (files: string[], rules: ClassRule[]): Linter.Config => ({
    files,
    ...(scope.stock.length ? { ignores: scope.stock } : {}),
    plugins: { "better-tailwindcss-examples": betterTailwind as never },
    rules: {
      "better-tailwindcss/no-restricted-classes": ["error", { restrict: toRestrict(rules.filter((r) => !r.softInExamples)) }],
      "better-tailwindcss-examples/no-restricted-classes": ["warn", { restrict: toRestrict(rules.filter((r) => r.softInExamples)) }],
    },
  });
  const exampleBlocks: Linter.Config[] = [
    examples(["system/**/*.examples.tsx", "composites/**/*.examples.tsx"], classRules),
    examples(["ui/**/*.examples.tsx"], [...classRules, surfaceClassRule]),
  ];

  // Motion (spec §6.1–6.2): spring tiers only, no ease-in, no `transition-all`. Card border (§6.6): Card already has its edge.
  const motionBlock: Linter.Config = {
    files: ["system/**", "ui/**", "composites/**", "apps/docs/**"],
    plugins: { compfolio: { rules: { motion, "card-border": cardBorder } } },
    rules: { "compfolio/motion": "error", "compfolio/card-border": "error" },
  };

  return [
    { ignores: scope.ignored },
    { files: SOURCE, languageOptions: { globals: { ...globals.browser, ...globals.node } } },
    ...base,
    {
      // Existing docs components set state in effects on purpose (mount flags); everywhere else these stay errors.
      files: ["apps/docs/**"],
      rules: { "react-hooks/set-state-in-effect": "warn", "react-hooks/static-components": "warn" },
    },
    { files: ["**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
    {
      // Layers (spec §4.3): system < ui < composites. A lower layer never imports a higher one.
      files: SOURCE,
      plugins: { boundaries },
      settings: {
        "import/resolver": { [fileURLToPath(new URL("./resolver.cjs", import.meta.url))]: { root } },
        "boundaries/root-path": root,
        "boundaries/elements": [
          { type: "system", pattern: "system/**" },
          { type: "ui", pattern: "ui/**" },
          { type: "composites", pattern: "composites/**" },
        ],
      },
      rules: {
        "boundaries/dependencies": [
          "error",
          {
            default: "allow",
            policies: [
              {
                from: { element: { type: "system" } },
                disallow: { to: { element: { types: ["ui", "composites"] } } },
                message:
                  "`system` is the lowest layer and may not import `ui` or `composites`. Move the shared code into `system/`, or pass it in as a prop.",
              },
              {
                from: { element: { type: "ui" } },
                disallow: { to: { element: { type: "composites" } } },
                message:
                  "`ui` may not import `composites`. Composites build on ui, not the other way round: move the shared part into `ui/` or `system/`.",
              },
            ],
          },
        ],
      },
    },
    ...classBlocks,
    ...exampleBlocks,
    motionBlock,
    // Stock pieces: every rule above reports as a warning (a config with no stock piece has nothing to add).
    ...(scope.stock.length ? [{ ...asWarnings([...base, ...classBlocks, motionBlock]), files: scope.stock }] : []),
    // `lintExempt` in a piece's meta.json: one rule off for one file, last so it beats every block above.
    ...lintExemptions(root),
  ];
}

export default compfolioConfig;
