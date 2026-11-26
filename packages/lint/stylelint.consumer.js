// Stylelint config for a project that installed Compfolio: the same rules as `stylelint.config.js`,
// but it skips the CSS files Compfolio installs under `styles/` (they hold the token values themselves).
// Stylelint resolves an extended config's relative `ignoreFiles` from this file's folder, which is
// `<project>/.compfolio/library/lint/`, so the globs start three folders up, at the project root.
import base from "./stylelint.config.js";
// Every path an install writes (generated into the shipped copy by the registry build; empty in the repo).
import { libraryFiles } from "./library-files.ts";

const installed = libraryFiles.filter((file) => file.endsWith(".css"));

/** @type {import("stylelint").Config} */
const config = {
  ...base,
  ignoreFiles: ["../../../**/node_modules/**", "../../../**/.next/**", "../../../.compfolio/**", ...installed.map((file) => `../../../**/${file}`)],
};

export default config;
