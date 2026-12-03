import { readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Test-only docs pages: the static export must not serve them (a host would answer 200 soft-404s). */
const TEST_PAGE = /^(a11y-fixture|sections-fixture)(\.|$)/;

/** Removes every top-level entry of `outDir` for a test-only page (folder, `.html`, `.txt`). Returns the names removed. */
export function stripTestPages(outDir) {
  const removed = readdirSync(outDir).filter((name) => TEST_PAGE.test(name));
  for (const name of removed) rmSync(join(outDir, name), { recursive: true, force: true });
  return removed;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const removed = stripTestPages(resolve(process.argv[2] ?? "out"));
  console.log(`stripped test pages: ${removed.join(", ") || "none"}`);
}
