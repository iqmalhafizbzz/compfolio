import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Mirror the generated `@/…` aliases so component tests resolve like the apps do.
const paths: Record<string, string[]> = JSON.parse(
  readFileSync(new URL("./tsconfig.paths.json", import.meta.url), "utf8"),
).compilerOptions.paths;
const alias = Object.entries(paths).map(([find, [target]]) => ({
  find: new RegExp(`^${find}$`),
  replacement: fileURLToPath(new URL(target, import.meta.url)),
}));

export default defineConfig({
  resolve: { alias },
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "node",
    include: [
      "apps/**/*.test.{ts,tsx}",
      "packages/**/*.test.{ts,tsx}",
      "scripts/**/*.test.{ts,tsx}",
      "system/**/*.test.{ts,tsx}",
      "ui/**/*.test.{ts,tsx}",
      "tests/**/*.test.ts",
    ],
    exclude: ["**/node_modules/**", "tests/e2e/**"],
  },
});
