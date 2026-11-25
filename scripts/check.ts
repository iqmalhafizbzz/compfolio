import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export interface Step {
  heading: string;
  commands: string[][];
}

/** Outputs of `build:tokens`, `build:style` and `gen`; any diff here means someone forgot to regenerate. */
export const GENERATED_PATHS = [
  "tsconfig.paths.json",
  "apps/docs/lib/examples-index.ts",
  "apps/docs/lib/component-index.ts",
  "apps/docs/lib/generated",
  "apps/docs/public/llms.txt",
  "apps/docs/public/llms-full.txt",
  "apps/docs/public/c",
  "system/tokens/semantic.css",
  "system/tokens/style.css",
  "system/tokens/style-report.md",
  "system/motion/motion.css",
  "system/typography/typography.css",
  "system/surfaces/surfaces.css",
];

/** The ordered checks behind `pnpm check` (E2E stays a separate `pnpm e2e`). */
export function steps(): Step[] {
  return [
    {
      heading: "Generated files are up to date",
      commands: [
        ["pnpm", "build:tokens"],
        ["pnpm", "build:style"],
        ["pnpm", "gen"],
        ["git", "diff", "--exit-code", "--", ...GENERATED_PATHS],
      ],
    },
    { heading: "Typecheck", commands: [["pnpm", "typecheck"]] },
    { heading: "Lint (ESLint)", commands: [["pnpm", "lint"]] },
    { heading: "Lint (Stylelint)", commands: [["pnpm", "lint:css"]] },
    { heading: "Tests", commands: [["pnpm", "test"]] },
  ];
}

function main() {
  const cwd = resolve(fileURLToPath(import.meta.url), "../..");
  for (const step of steps()) {
    console.log(`\n=== ${step.heading} ===`);
    for (const [cmd, ...args] of step.commands) {
      const { status } = spawnSync(cmd, args, { cwd, stdio: "inherit" });
      if (status !== 0) {
        const hint = cmd === "git" ? " (generated files are stale: run `pnpm build:tokens && pnpm build:style && pnpm gen` and commit the result)" : "";
        console.error(`\nFAILED: ${step.heading}${hint}`);
        process.exit(status ?? 1);
      }
    }
  }
  console.log("\nAll checks passed.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
