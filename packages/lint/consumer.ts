import jsxA11y from "eslint-plugin-jsx-a11y";
import tseslint from "typescript-eslint";
import type { Linter } from "eslint";
import { isAbsolute, join } from "node:path";
import { classRules, toRestrict } from "./class-rules";
import { libraryFiles } from "./library-files";
import { motion } from "./rules/motion";
import { cardBorder } from "./rules/card-border";
import { tailwindPlugin } from "./tailwind";

export interface ConsumerOptions {
  /** The global CSS file that imports Tailwind (the plugin reads your theme from it). Default: shadcn's usual `app/globals.css`. */
  entryPoint?: string;
  /** Your project folder, which `entryPoint` is relative to and where `tailwindcss` is resolved from. Default: the current directory. */
  cwd?: string;
  /** Also lint the files Compfolio installed (`components/ui/button.tsx`, `lib/utils.ts`, ...). Default: false; they are library-owned and overwritten on update. */
  lintLibrary?: boolean;
  /** The files these rules apply to. Default: every TypeScript/JavaScript source file. */
  files?: string[];
}

const SOURCE = ["**/*.{ts,tsx,js,jsx,mjs,cjs}"];

/**
 * Compfolio's lint rules for a project that installed Compfolio pieces: the class rules, the motion rule, the Card border rule and
 * accessibility, all as errors, for your own source files. There are no layer rules and no piece status.
 * Spread it into your own `eslint.config.*`; to turn a rule down or off, add a later entry that sets it.
 */
export function consumerConfig(options: ConsumerOptions = {}): Linter.Config[] {
  const files = options.files ?? SOURCE;
  const cwd = options.cwd ?? process.cwd();
  const entry = options.entryPoint ?? "app/globals.css";
  const entryPoint = isAbsolute(entry) ? entry : join(cwd, entry);
  return [
    ...(options.lintLibrary ? [] : [{ ignores: ["**/.compfolio/**", ...libraryFiles.map((f) => `**/${f}`)] }]),
    { files, languageOptions: { parser: tseslint.parser as never } },
    { ...jsxA11y.flatConfigs.recommended, files },
    {
      ...tailwindPlugin(files, cwd, entryPoint),
      rules: {
        "better-tailwindcss/no-conflicting-classes": "error",
        "better-tailwindcss/no-restricted-classes": ["error", { restrict: toRestrict(classRules) }],
      },
    },
    { files, plugins: { compfolio: { rules: { motion, "card-border": cardBorder } } }, rules: { "compfolio/motion": "error", "compfolio/card-border": "error" } },
  ];
}

export default consumerConfig;
