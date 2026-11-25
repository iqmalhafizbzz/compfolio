/**
 * Restricted class patterns for `better-tailwindcss/no-restricted-classes` (spec §7.3, rules/global.md).
 * Patterns are unanchored regexes run against the whole class, variants included, so each one allows an
 * optional `variant:` prefix. The first matching rule wins; `$0` in a message is the offending class.
 */
export interface ClassRule {
  pattern: string;
  message: string;
  /** Demo scaffolding (`*.examples.tsx`) may break this rule: it reports as a warning there. */
  softInExamples?: boolean;
}

/** The `{ pattern, message }` pair the plugin's `restrict` option accepts (no extra keys). */
export const toRestrict = (rules: ClassRule[]) => rules.map(({ pattern, message }) => ({ pattern, message }));

const V = String.raw`^(?:[^:\s]+:)*!?`; // optional variants (`hover:`, `data-[state=open]:`) and important marker
const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|mauve|olive|mist|taupe";
const COLOR_UTILS = "bg|text|border(?:-[xytblrse])?|ring|ring-offset|fill|stroke|outline|decoration|divide|from|via|to|shadow|accent|caret|placeholder";
const SEMANTIC_BORDER =
  "background|foreground|card(?:-foreground)?|popover(?:-foreground)?|primary(?:-foreground)?|secondary(?:-foreground)?|muted(?:-foreground)?|accent(?:-foreground)?|destructive|ring|sidebar(?:-[\\w-]+)?|chart-\\d|surface-\\d|current";
// The documented exceptions (spec §6.6): the invalid state, and the focus border (`ring`, or `foreground` at 40%).
const BORDER_EXCEPTIONS = String.raw`(?:[^:\s]+:)*(?:aria-invalid:border-destructive(?:/[\w.\[\]%-]+)?|[\w-]*focus[\w-]*:border-(?:ring|foreground/40))!?$`;
const NONZERO = String.raw`(?!0+(?:\.0+)?!?$)\d+(?:\.\d+)?!?$`; // a number that is not zero

export const classRules: ClassRule[] = [
  {
    pattern: `${V}h-${NONZERO}`,
    message: "Raw height `$0` bypasses the size tokens. Use `h-(--control)` (the control height token) instead.",
    softInExamples: true,
  },
  {
    pattern: `${V}(?:min-h|min-w|w)-(?:7|8|9|10)!?$`,
    message: "Raw control-sized `$0` bypasses the size tokens. Use `h-(--control)` (or `size-(--control)` for a square) instead.",
    softInExamples: true,
  },
  {
    pattern: `${V}size-${NONZERO}`,
    message: "Raw square size `$0` bypasses the size tokens. Use `size-(--icon)` (the icon size token) instead.",
    softInExamples: true,
  },
  {
    pattern: `${V}px-${NONZERO}`,
    message: "Raw horizontal padding `$0` bypasses the size tokens. Use `px-(--px)` (the control padding token) instead.",
    softInExamples: true,
  },
  {
    pattern: `${V}(?:pl|pr|ps|pe)-${NONZERO}`,
    message: "Raw side padding `$0` bypasses the size tokens. Use `px-(--px)` (the control padding token) instead.",
    softInExamples: true,
  },
  {
    pattern: `${V}py-${NONZERO}`,
    message:
      "Raw vertical padding `$0` bypasses the size tokens. Let the control height set it with `h-(--control)`, or use `py-[calc((var(--control)-var(--lh-body))/2)]`.",
    softInExamples: true,
  },
  {
    pattern: `${V}gap-${NONZERO}`,
    message: "Raw gap `$0` bypasses the size tokens. Use `gap-(--gap)` (the gap token) instead.",
    softInExamples: true,
  },
  {
    pattern: `${V}gap-[xy]-${NONZERO}`,
    message: "Raw axis gap `$0` bypasses the size tokens. Use `gap-(--gap)` (the gap token) instead.",
    softInExamples: true,
  },
  {
    pattern: `${V}text-(?:xs|sm|base|lg|xl|\\dxl)(?:/[\\w.\\[\\]%-]+)?!?$`,
    message:
      "Font size `$0` is not a type role. Use `typeClass()` or `text-(length:--fs-<role>) leading-(--lh-<role>)` with a role from the type scale.",
    softInExamples: true,
  },
  {
    pattern: `${V}(?:${COLOR_UTILS})-(?:black|white|(?:${PALETTE})-\\d+)(?:/[\\w.\\[\\]%-]+)?!?$`,
    message:
      "Palette colour `$0` is not a semantic token. Use a semantic token such as `bg-primary`, `text-foreground`, `text-muted-foreground`, `border-border` or `ring-ring`.",
  },
  {
    pattern: `${V}text-(?:foreground|muted-foreground)/[\\d.\\[\\]%]+!?$`,
    message: "Do not dim text with opacity (`$0`). Use `text-muted-foreground` for secondary text and `text-foreground` otherwise.",
  },
  {
    pattern: `^(?!${BORDER_EXCEPTIONS})${V}border(?:-[xytblrse])?-(?:${SEMANTIC_BORDER})(?:/[\\w.\\[\\]%-]+)?!?$`,
    message:
      "Border colour `$0` is not allowed. Use `border-border` (or `border-input` for form controls); only `aria-invalid:border-destructive` and the focus borders `focus-visible:border-ring` / `focus-visible:border-foreground/40` are exceptions (spec §6.6).",
    softInExamples: true,
  },
  {
    pattern: `${V}shadow-(?:xs|sm|md|lg|xl|2xl)!?$`,
    message: "Drop shadow `$0` is not a surface. Only floating things get shadows: wrap the element in `<Elevated offset={n}>` instead.",
    softInExamples: true,
  },
  {
    pattern: `${V}duration-(?!0!?$)\\d+!?$`,
    message:
      "Raw duration `$0` is not a motion tier. Use `duration-(--spring-fast-duration) ease-(--spring-fast-ease)` (or `--spring-moderate-*` / `--spring-slow-*`).",
    softInExamples: true,
  },
  {
    pattern: `(?:^|:)focus-visible:ring-(?:\\d|\\[)`,
    message:
      "Do not draw focus with a `ring-*` utility (`$0`). Use the focus indicator described in rules/global.md: a 1px outline in the `ring` colour, drawn with a small gap.",
  },
  {
    // Skips `[--custom-property]` values and `var(...)` forms, which are how size tokens are consumed.
    pattern: `${V}[\\w-]+-\\[(?!--)(?![^\\]]*var\\()[^\\]]+\\](?:/[\\w.%-]+)?!?$`, // must end the class, so `data-[state=open]:` variants do not match
    message:
      "Arbitrary value `$0` is not a named token. Add or use a named token (a size, type or colour token) instead of a one-off value.",
    softInExamples: true,
  },
];

/** Applies to `ui/` only: surface levels are never hard-coded in a piece. */
export const surfaceClassRule: ClassRule = {
  pattern: `${V}(?:bg|shadow)-surface-\\d`,
  message: "Do not hard-code a surface level (`$0`). Wrap the element in `<Elevated offset={n}>` so it lifts from whatever it sits on.",
};
