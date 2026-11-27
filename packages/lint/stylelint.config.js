// Stylelint config for authored CSS. Generated files and the token source of truth are ignored;
// every message names the fix (a `var(--…)` token, or `--spring-*` for motion).
const colourFix = "Use a colour token, `var(--…)` (e.g. `var(--foreground)`), instead of a literal colour.";
const motionFix =
  "Use the motion tokens `--spring-*` (via `var(--spring-…)`) instead of a hand-written duration or timing function.";

const colourFunctions = [
  "rgb",
  "rgba",
  "hsl",
  "hsla",
  "hwb",
  "lab",
  "lch",
  "oklab",
  "oklch",
  "color",
];

/** @type {import("stylelint").Config} */
const config = {
  ignoreFiles: [
    "**/node_modules/**",
    "**/.next/**",
    "apps/docs/out/**",
    "**/.wrangler/**",
    "scripts/fixtures/**",
    "**/scripts/fixtures/**",
    "**/system/tokens/semantic.css",
    "**/system/tokens/style.css",
    "**/system/tokens/primitives.css",
    "**/system/motion/motion.css",
    "**/system/typography/typography.css",
    "**/system/surfaces/surfaces.css",
  ],
  rules: {
    // Tailwind v4 at-rules.
    "at-rule-no-unknown": [
      true,
      {
        ignoreAtRules: [
          "theme",
          "utility",
          "custom-variant",
          "source",
          "apply",
          "layer",
          "plugin",
          "reference",
          "variant",
          "config",
        ],
      },
    ],
    "color-no-hex": [true, { message: colourFix }],
    "color-named": ["never", { message: colourFix }],
    "function-disallowed-list": [
      [...colourFunctions, "cubic-bezier", "steps", "linear"],
      {
        message: (/** @type {string} */ name) =>
          colourFunctions.includes(name) ? colourFix : motionFix,
      },
    ],
    "declaration-property-value-disallowed-list": [
      {
        "/^(-webkit-)?(transition|animation)(-timing-function)?$/": [
          "/(?<![\\w-])(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end)(?![\\w-])/",
        ],
        "/^(transition|animation)(-duration)?$/": ["/(?<![\\w-])\\d*\\.?\\d+m?s\\b/"],
      },
      { message: motionFix },
    ],
  },
};

export default config;
