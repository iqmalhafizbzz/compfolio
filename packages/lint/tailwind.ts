import type { Linter } from "eslint";
import betterTailwind from "eslint-plugin-better-tailwindcss";

/**
 * The `better-tailwindcss` plugin and its settings for one set of files, without any rules.
 * `cwd` is where the plugin resolves `tailwindcss` from; `entryPoint` is the global CSS file it reads.
 */
export function tailwindPlugin(files: string[], cwd: string, entryPoint: string): Linter.Config {
  return {
    files,
    plugins: { "better-tailwindcss": betterTailwind as never },
    settings: { "better-tailwindcss": { cwd, entryPoint } },
  };
}
