import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SHADCN_VERSION, installCommand } from "./install";
import { installPrompt } from "./make-it-yours";

describe("install commands", () => {
  it("pin the shadcn CLI version the install flow is tested with", () => {
    expect(installCommand("button")).toBe(`npx shadcn@${SHADCN_VERSION} add @compfolio/button`);
    expect(installPrompt("")).toContain(`npx shadcn@${SHADCN_VERSION} add @compfolio/<name>`);
    expect(installCommand("button")).not.toContain("@latest");
  });

  it("is the shadcn version the repo (and pnpm test:consumer) runs", () => {
    const pkg = JSON.parse(readFileSync(resolve(fileURLToPath(import.meta.url), "../../../../package.json"), "utf8"));
    expect(pkg.devDependencies.shadcn).toBe(SHADCN_VERSION);
  });
});
