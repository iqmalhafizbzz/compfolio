// Stylelint config for a project that installed Compfolio: the same rules as `stylelint.config.js`,
// but it skips the CSS files Compfolio installs under `styles/` (they hold the token values themselves).
// Stylelint resolves an extended config's relative `ignoreFiles` from this file's folder, which is
// `<project>/.compfolio/library/lint/`, so the globs start three folders up, at the project root.
import base from "./stylelint.config.js";

const installed = ["primitives", "semantic", "style", "motion", "sizes", "surfaces", "typography"];

/** @type {import("stylelint").Config} */
const config = {
  ...base,
  ignoreFiles: ["../../../**/node_modules/**", "../../../**/.next/**", "../../../.compfolio/**", `../../../**/styles/{${installed.join(",")}}.css`],
};

export default config;
