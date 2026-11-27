import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export interface Step {
  heading: string;
  commands: string[][];
}

/** Outputs of `build:tokens`, `build:style` and `gen`. */
export const GENERATED_PATHS = [
  "tsconfig.paths.json",
  "apps/docs/lib/examples-index.ts",
  "apps/docs/lib/component-index.ts",
  "apps/docs/lib/generated",
  "apps/docs/public/llms.txt",
  "apps/docs/public/llms-full.txt",
  "apps/docs/public/c",
  "apps/docs/public/rules.md",
  "apps/docs/public/r",
  "system/tokens/semantic.css",
  "system/tokens/style.css",
  "system/tokens/style-report.md",
  "system/motion/motion.css",
  "system/typography/typography.css",
  "system/surfaces/surfaces.css",
];

/** CI only: a clean checkout regenerates from committed sources, so any change here means generated files were not committed. `git status` always exits 0, so this fails on any output. */
export const CI_GUARD = `out=$(git status --porcelain --untracked-files=all -- ${GENERATED_PATHS.join(" ")}); if [ -n "$out" ]; then echo "$out"; exit 1; fi`;

const SNAPSHOT = ["pnpm", "exec", "tsx", "scripts/lib/generated-snapshot.ts"];

/** The ordered checks behind `pnpm check` (E2E stays a separate `pnpm e2e`). */
export function steps(env: Record<string, string | undefined> = process.env): Step[] {
  return [
    {
      heading: "Generated files match their sources",
      commands: [
        [...SNAPSHOT, "before"],
        ["pnpm", "build:tokens"],
        ["pnpm", "build:style"],
        ["pnpm", "gen"],
        [...SNAPSHOT, "compare"],
        ...(env.CI ? [["sh", "-c", CI_GUARD]] : []),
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
      const { status, error } = spawnSync(cmd, args, { cwd, stdio: "inherit" });
      if (status !== 0) {
        const hint = step.commands.length > 1 ? " (generated files are out of date or uncommitted: run `pnpm build:tokens && pnpm build:style && pnpm gen`, then commit the regenerated files)" : "";
        console.error(`\nFAILED: ${step.heading}${hint}`);
        if (error) console.error(`Could not run \`${[cmd, ...args].join(" ")}\`: ${error.message}`);
        process.exit(status ?? 1);
      }
    }
  }
  console.log("\nAll checks passed.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
