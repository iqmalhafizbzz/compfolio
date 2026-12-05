export type HookKind = "control" | "row";
export type Unmapped = { hook: string; utility: string };

/** Hooks sized as one control (button, input, …): height, padding, gap and icon follow the size tokens. */
export const CONTROL_HOOKS: Record<string, HookKind> = Object.fromEntries(
  [
    "cn-button-size-default",
    "cn-button-size-icon",
    "cn-input",
    "cn-select-trigger",
    "cn-toggle-size-default",
    "cn-tabs-list",
    "cn-tabs-trigger",
  ].map((h) => [h, "control" as const]),
);

/** Menu-style rows: horizontal padding is `--item-px`, vertical padding centres a body-height line in a control. */
export const ROW_HOOKS: Record<string, HookKind> = Object.fromEntries(
  [
    "cn-select-item",
    "cn-dropdown-menu-item",
    "cn-context-menu-item",
    "cn-menubar-item",
    "cn-command-item",
    "cn-combobox-item",
    "cn-sidebar-menu-button",
  ].map((h) => [h, "row" as const]),
);

function splitVariants(token: string): { variants: string[]; utility: string } {
  const variants: string[] = [];
  let rest = token;
  for (;;) {
    const i = firstTopLevelColon(rest);
    if (i === -1) break;
    variants.push(rest.slice(0, i));
    rest = rest.slice(i + 1);
  }
  return { variants, utility: rest };
}

function firstTopLevelColon(token: string): number {
  let depth = 0;
  for (let i = 0; i < token.length; i++) {
    const c = token[i];
    if (c === "[" || c === "(") depth++;
    else if (c === "]" || c === ")") depth--;
    else if (c === ":" && depth === 0) return i;
  }
  return -1;
}

const APPLY = /@apply\s+([^;]+);/g;

/** Removes the `.style-vega { … }` wrapper and every `style-<name>:` variant inside `@apply`. */
export function unwrapStyle(css: string): string {
  const open = css.indexOf("{", css.indexOf(".style-vega"));
  const close = css.lastIndexOf("}");
  if (open === -1 || close === -1) throw new Error("unwrapStyle: no .style-vega wrapper found");
  const trailingNewline = /\n\s*$/.test(css);
  const inner = css
    .slice(open + 1, close)
    .trim()
    .split("\n")
    .map((line) => line.replace(/^ {2}/, ""))
    .join("\n");
  const cleaned = inner.replace(APPLY, (_m, body: string) => {
    const kept = body
      .trim()
      .split(/\s+/)
      .filter((t) => !splitVariants(t).variants.some((v) => /^style-[a-z0-9]+$/.test(v)));
    return `@apply ${kept.join(" ")};`;
  });
  return trailingNewline ? `${cleaned}\n` : cleaned;
}

const SIZE_PROP =
  /^-?(h|w|min-h|min-w|max-h|max-w|size|p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y|inset|top|right|bottom|left)-/;
const TEXT_SIZE = /^text-(xs|sm|base|lg|xl|[2-9]xl)$/;
const RADIUS = /^rounded(-|$)/;

/** Classifies the utility part of a token as a size/spacing/type-size or radius utility. */
export function sizeKind(token: string): "size" | "radius" | null {
  const utility = splitVariants(token).utility.replace(/!$/, "");
  if (/-0$/.test(utility) && SIZE_PROP.test(utility)) return null; // zero is not a size to tokenise
  if (SIZE_PROP.test(utility) || TEXT_SIZE.test(utility)) return "size";
  if (RADIUS.test(utility)) return "radius";
  return null;
}

// Vega's default control is h-9 / size-9 (36px), which is what `--control` carries.
const NUM = String.raw`\d+(?:\.\d+)?`;

function mapToken(token: string, kind: HookKind): string | null {
  const { variants, utility: raw } = splitVariants(token);
  const important = raw.endsWith("!") ? "!" : "";
  const u = raw.replace(/!$/, "");
  const prefix = variants.map((v) => `${v}:`).join("");
  const out = (s: string) => `${prefix}${s}${important}`;
  const svgVariant = variants.some((v) => v.includes("svg"));

  if (/-0$/.test(u)) return null;
  if (/^h-9$/.test(u)) return out("h-(--control)");
  if (/^size-9$/.test(u) && !svgVariant) return out("size-(--control)");
  if (new RegExp(`^size-${NUM}$`).test(u) && svgVariant) return out("size-(--icon)");
  if (new RegExp(`^px-${NUM}$`).test(u)) return out(kind === "row" ? "px-(--item-px)" : "px-(--px)");
  if (kind === "row" && new RegExp(`^py-${NUM}$`).test(u)) return out("py-[calc((var(--control)-var(--lh-body))/2)]");
  if (new RegExp(`^gap-${NUM}$`).test(u)) return out("gap-(--gap)");
  if (/^text-(xs|sm|base)$/.test(u)) return `${prefix}text-(length:--fs-body)${important} ${prefix}leading-(--lh-body)${important}`;
  return null;
}

const LISTED_HOOKS: Record<string, HookKind> = { ...CONTROL_HOOKS, ...ROW_HOOKS };

const HOOK_BLOCK = /(\.cn-[a-z0-9-]+)(\s*\{)([^{}]*)(\})/g;

/**
 * Maps Vega's size utilities onto Compfolio's size tokens for the listed hooks only.
 * Size/spacing utilities that have no mapping are returned in `unmapped`.
 */
export function mapSizeUtilities(
  css: string,
  hooks: Record<string, HookKind>,
): { css: string; unmapped: Unmapped[] } {
  const unmapped: Unmapped[] = [];
  const out = css.replace(HOOK_BLOCK, (whole, sel: string, open: string, body: string, close: string) => {
    const hook = sel.slice(1);
    const kind = hooks[hook];
    if (!kind) return whole;
    const newBody = body.replace(APPLY, (_m, list: string) => {
      const tokens = list.trim().split(/\s+/);
      const mapped = tokens.map((t) => {
        const m = mapToken(t, kind);
        if (m) return m;
        if (sizeKind(t) === "size") unmapped.push({ hook, utility: t });
        return t;
      });
      return `@apply ${mapped.join(" ")};`;
    });
    return `${sel}${open}${newBody}${close}`;
  });
  return { css: out, unmapped };
}

/**
 * Editable fields (text inputs, textareas, native selects, OTP slots). iOS Safari zooms the page on focus when a
 * field's text is under 16px, and the size tokens set body text to 13px, so on touch these hooks get 16px.
 * The select and combobox triggers are buttons, which iOS does not zoom, so they stay on the body size.
 */
export const TOUCH_FIELD_HOOKS = [
  "cn-input",
  "cn-textarea",
  "cn-native-select",
  "cn-input-group-input",
  "cn-input-group-textarea",
  "cn-input-otp-slot",
  "cn-command-input",
  "cn-questionnaire-input",
];

/** Utilities Vega applies that neither Tailwind nor tw-animate-css provide (Ruling I); none are dropped. */
export const DEFINED_UTILITIES: Record<string, { css: string; why: string }> = {
  "no-scrollbar": {
    css: "  -ms-overflow-style: none;\n  scrollbar-width: none;\n  &::-webkit-scrollbar {\n    display: none;\n  }",
    why: "shadcn app-only utility used by scrolling lists (combobox, command, tabs); hides the scrollbar, plain CSS.",
  },
};

const HEADER = `/*
 * Generated by scripts/build-style.ts from shadcn/ui's style-vega.css. Do not edit.
 * Derived from shadcn/ui (MIT), see THIRD_PARTY_NOTICES.md.
 * Control and row sizes sit on Compfolio's size tokens (--control, --px, --item-px, --gap, --icon);
 * colours resolve through semantic.css via shadcn's token names.
 */
`;

/** Every \`@apply\` token of every hook, per hook, after mapping (used for the report and utility checks). */
export function hookTokens(css: string): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [, sel, , body] of css.matchAll(HOOK_BLOCK)) {
    const tokens: string[] = [];
    for (const [, list] of body.matchAll(APPLY)) tokens.push(...list.trim().split(/\s+/));
    (result[sel.slice(1)] ??= []).push(...tokens);
  }
  return result;
}

const HAS_RULE = /\n*[ \t]*(\.cn-[a-z0-9-]+):has\(> (\[[^\]]+\])\) \{\s*@apply ([^;]+);\s*\}\n/g;

/**
 * shadcn's style map (what the CLI and the registry build read) keys one class per hook and cannot carry a
 * conditional selector or a plain declaration. Fold both into the hook's own `@apply` as Tailwind variants:
 * `.cn-x:has(> [a=b]) { @apply u }` becomes `has-[>[a=b]]:u` on `.cn-x`, and each touch field gets `pointer-coarse:text-[16px]`.
 */
function foldIntoApply(css: string): string {
  const addTo = (out: string, hook: string, tokens: string) =>
    out.replace(new RegExp(`(\\.${hook} \\{[^}]*@apply [^;]+)(;)`), (_m, head: string, semi: string) => `${head} ${tokens}${semi}`);
  let out = css;
  for (const [whole, hook, attr, list] of css.matchAll(HAS_RULE)) {
    out = out.replace(whole, "\n");
    const variant = `has-[>${attr}]:`;
    out = addTo(out, hook.slice(1), list.trim().split(/\s+/).map((t) => variant + t).join(" "));
  }
  for (const hook of TOUCH_FIELD_HOOKS) out = addTo(out, hook, "pointer-coarse:text-[16px]");
  return out;
}

export type PieceSheet = { source: string; css: string };

/**
 * Applies per-piece hook CSS: each `.cn-*` rule in a piece sheet replaces Vega's rule for that hook, in place.
 * Same shape as style.css itself: bare single-class rules made only of `@apply`. A hook Vega doesn't have is an
 * error (new hooks are a separate decision), and so is one hook set by two sheets.
 */
export function applyPieceSheets(css: string, sheets: PieceSheet[], hooks: Record<string, HookKind> = {}): { css: string; overrides: [string, string][] } {
  const seen = new Map<string, string>();
  let out = css;
  for (const { source, css: raw } of sheets) {
    const text = raw.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of text.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      const prelude = m[1].trim();
      const decls = splitDecls(m[2]);
      if (!/^\.cn-[a-z0-9-]+$/.test(prelude)) throw new Error(`${source}: "${prelude.replace(/\s+/g, " ")}" is not a bare single-class .cn-* rule`);
      if (decls.length === 0) throw new Error(`${source}: ${prelude} is empty`);
      const bad = decls.find((d) => !d.startsWith("@apply "));
      if (bad) throw new Error(`${source}: ${prelude} may hold only @apply, found "${bad}"`);
      const hook = prelude.slice(1);
      if (seen.has(hook)) throw new Error(`${hook} is set by both ${seen.get(hook)} and ${source}`);
      if (hooks[hook]) {
        const raw = decls.flatMap((d) => d.slice("@apply ".length).trim().split(/\s+/)).find(isRawSize);
        if (raw) throw new Error(`${source}: ${prelude} is size-mapped; write the size token instead of raw \`${raw}\` (e.g. h-(--control), px-(--px), gap-(--gap), size-(--icon), text-(length:--fs-body))`);
      }
      seen.set(hook, source);
      const rule = new RegExp(`^\\.${hook} \\{[^}]*\\}`, "m");
      if (!rule.test(out)) throw new Error(`${source}: ${prelude} is not a hook in the Vega style (new hooks are not supported yet)`);
      out = out.replace(rule, () => `${prelude} {\n${decls.map((d) => `  ${d};`).join("\n")}\n}`);
    }
    if (text.replace(/([^{}]*)\{([^{}]*)\}/g, "").trim()) throw new Error(`${source}: unexpected content outside rules`);
  }
  return { css: out, overrides: [...seen].map(([h, f]) => [h, f] as [string, string]) };
}

/** Splits declarations on `;` outside brackets and parentheses, so `bg-[url(a;b)]` stays whole. */
function splitDecls(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const c of body) {
    if (c === "[" || c === "(") depth++;
    else if (c === "]" || c === ")") depth--;
    if (c === ";" && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += c;
  }
  parts.push(cur);
  return parts.map((d) => d.trim()).filter(Boolean);
}

/** A size/spacing utility written with a raw scale value (`h-9`, `text-sm`) rather than a token (`h-(--control)`, `py-[calc(...)]`). */
function isRawSize(token: string): boolean {
  return sizeKind(token) === "size" && !/\(--|\[/.test(splitVariants(token).utility);
}

export function buildStyleCss(vega: string, sheets: PieceSheet[] = []): { css: string; report: string } {
  const { css: sized, unmapped } = mapSizeUtilities(unwrapStyle(vega), LISTED_HOOKS);
  // Authored piece rules replace Vega's after size mapping, so they pass through as written; the has/touch folds still run on them.
  const { css: mapped, overrides } = applyPieceSheets(sized, sheets, LISTED_HOOKS);
  const extras = Object.entries(DEFINED_UTILITIES).map(([name, { css }]) => `@utility ${name} {\n${css}\n}`);
  const css = [
    HEADER.trimEnd(),
    "",
    "/* `dark:` follows the `.dark` class the docs shell and apps set, not the OS preference alone; the nearest theme class wins, so a `.light` island inside `.dark` uses light values and a `.dark` box inside `.light` uses dark values. */",
    "@custom-variant dark (&:is(.dark, .dark *):not(.dark .light, .dark .light *));",
    "",
    ...extras.flatMap((e) => [e, ""]),
    foldIntoApply(mapped).trim(),
    "",
    "/* shadcn's CLI keeps this marker on installed headings and maps it to the `font-heading` utility (our `--font-heading` token). */",
    ".cn-font-heading {\n  @apply font-heading;\n}",
    "",
  ].join("\n");

  // Report: leftover size/spacing/radius utilities per hook (the Phase 4 to-do list).
  const tokens = hookTokens(css);
  const mappedHooks = Object.keys(LISTED_HOOKS).filter((h) => h in tokens);
  const leftoverOf = (hook: string) => [...new Set(tokens[hook].filter((t) => sizeKind(t)))];
  const leftover = Object.keys(tokens).sort().filter((h) => leftoverOf(h).length > 0);
  const lines: string[] = [
    "# style.css report",
    "",
    "Generated by `scripts/build-style.ts`. Do not edit.",
    "",
    `Hooks in style.css: ${Object.keys(tokens).length}. Mapped onto size tokens: ${mappedHooks.length} (${mappedHooks.join(", ")}).`,
    `${leftover.length} hooks still carry raw size/spacing utilities (Phase 4); the list is below.`,
    "",
    "## Ruling I: utilities Vega applies that Tailwind and tw-animate-css do not provide",
    "",
    ...Object.entries(DEFINED_UTILITIES).map(([n, { why }]) => `- defined \`${n}\`: ${why}`),
    "- dropped: none.",
    "",
    "## Custom variants",
    "",
    "- `@custom-variant dark (&:is(.dark, .dark *):not(.dark .light, .dark .light *))`: Vega's `dark:` utilities follow the `.dark` class set by the docs shell, not only the OS preference, and the nearest theme class wins for one nesting level: a `.light` island nested in `.dark` uses the light values, a `.dark` box in `.light` the dark ones.",
    "- Colours: style.css defines none. Sidebar colours come from semantic.css (token-values.ts). Vega's literal `bg-black/10` (overlay backdrops) and `bg-white` (slider thumb) are kept: no shadcn or Fluid token exists for a theme-independent scrim or thumb, and the test guard allow-lists exactly those two.",
    `- Touch (\`@media (pointer: coarse)\`): editable fields (${TOUCH_FIELD_HOOKS.map((h) => `\`${h}\``).join(", ")}) get \`pointer-coarse:text-[16px]\` in their own \`@apply\` (a plain 16px, so line-height is unchanged), because the body size (13px) would make iOS zoom on focus. The select and combobox triggers are buttons, not fields, and stay on the body size.`,
    "- Folded: Vega's `.cn-card-content:has(> [data-slot=questionnaire-choices])` rule is merged into `.cn-card-content` as `has-[>[data-slot=questionnaire-choices]]:` utilities, because the registry's style map keeps one class per hook and cannot carry a conditional selector.",
    "- Every other variant Vega uses (data-open, data-checked, in-*, group-data-*, supports-*) is built into Tailwind 4.",
    "",
    ...(overrides.length ? ["## Piece overrides", "", ...overrides.map(([h, f]) => `- \`${h}\` \u2190 \`${f}\``), ""] : []),
    "## Size, spacing and radius utilities left per hook (Phase 4)",
    "",
  ];
  for (const hook of leftover) {
    const left = leftoverOf(hook);
    lines.push(`- \`${hook}\`${hook in LISTED_HOOKS ? " (mapped)" : ""}: ${left.map((t) => `\`${t}\``).join(" ")}`);
  }
  lines.push(
    "",
    `Unmapped in listed hooks: ${unmapped.length}.`,
    "",
    "## Other Phase 4 items",
    "",
    "- Accordion height animation: `animate-accordion-down`/`-up` (tw-animate-css) read Radix's `--radix-accordion-content-height`; Base UI exposes `--accordion-panel-height`, so the height animation needs rewiring.",
    "",
  );
  return { css, report: lines.join("\n") };
}
