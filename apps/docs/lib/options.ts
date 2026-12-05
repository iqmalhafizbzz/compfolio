/**
 * Options boards (`/options/<batch>`): the style decisions for one Phase 4c batch, each shown as 2–3 variants.
 * Variant `a` is the stock look where there is one. The variants are previews only: their CSS lives in
 * `app/options/[batch]/options.css`, scoped to `[data-option][data-variant]`, and never touches the components.
 * Not listed in the sidebar, search, llms or the registry; linked from the build log and the board.
 */

export type VariantId = "a" | "b" | "c";

export interface OptionVariant {
  id: VariantId;
  label: string;
  /** One line on what changes and where it comes from. */
  note: string;
}

/** What renders in each cell; `apps/docs/components/option-demos.tsx` maps these to real components. */
export type DemoKind =
  | "corners"
  | "hover"
  | "press"
  | "toggle-press"
  | "weight"
  | "text"
  | "glyph"
  | "outline"
  | "group-spacing"
  | "chip"
  | "toggle-on";

export interface OptionDecision {
  /** `B<batch>-<slug>`: what the user replies with. */
  id: string;
  question: string;
  /** Where the choice comes from: shadcn default, Fluid principle, Emil, or a spec decision. */
  source: string;
  /** `open`: no reply keeps stock (a). `confirm`: decided in the spec, so no reply lands the decided look (b). */
  status: "open" | "confirm";
  pieces: string[];
  demo: DemoKind;
  variants: OptionVariant[];
  /** Extra context shown under the variants, such as alternatives that are not drawn. */
  note?: string;
  /** For the e2e: the elements in each cell (all matches are read) and the computed properties that differ between variants. */
  probe: { selector: string; properties: string[] };
}

export interface OptionBatch {
  title: string;
  pieces: string[];
  decisions: OptionDecision[];
}

/** The variant that lands when the user doesn't reply for this decision. */
export function noReplyVariant(decision: OptionDecision): VariantId {
  return decision.status === "confirm" ? "b" : "a";
}

export const optionBatches: Record<string, OptionBatch> = {
  "1": {
    title: "Batch 1: Buttons & toggles",
    pieces: ["button", "button-group", "toggle", "toggle-group", "badge", "kbd", "spinner"],
    decisions: [
      {
        id: "B1-corners",
        question: "Which corner shape do buttons, toggles and badges share?",
        source: "shadcn: buttons and toggles use the radius token (rounded-md), badges are pills (rounded-4xl)",
        status: "open",
        pieces: ["button", "button-group", "toggle", "badge"],
        demo: "corners",
        variants: [
          { id: "a", label: "Stock", note: "Buttons and toggles on --radius-md, badges as pills (shadcn)." },
          { id: "b", label: "Radius token for badges", note: "Badges take --radius-sm, the corner shadcn gives Kbd, so badges and keys match." },
          { id: "c", label: "Pill everywhere", note: "Buttons, toggles and groups go fully round, like shadcn's badge." },
        ],
        probe: { selector: "[data-slot='badge']", properties: ["border-top-left-radius"] },
      },
      {
        id: "B1-hover",
        question: "How does a button or toggle show hover?",
        source: "shadcn: a per-variant colour shade (primary/80, muted). Fluid (spec §6.5–6.6): the --hover overlay on the current surface",
        status: "open",
        pieces: ["button", "toggle"],
        demo: "hover",
        variants: [
          { id: "a", label: "Stock shade", note: "Each variant swaps to its own lighter or muted colour (shadcn)." },
          { id: "b", label: "Overlay tint", note: "Every variant keeps its colour and gains the --hover ink tint (4% light / 6% dark)." },
        ],
        probe: { selector: "[data-demo='hover'][data-slot='button']", properties: ["background-color", "background-image"] },
      },
      {
        id: "B1-press",
        question: "Confirm the button press feedback: Emil's scale(0.97) on :active, fast tier.",
        source: "Spec §6.2 (decided): Emil, scale(0.97) on :active, fast tier. shadcn moves the button down 1px",
        status: "confirm",
        pieces: ["button"],
        demo: "press",
        variants: [
          { id: "a", label: "Stock nudge", note: "translate-y-px while held (shadcn)." },
          {
            id: "b",
            label: "Scale 0.97",
            note: "scale(0.97) while held, on the fast tier (the decided look). With reduced motion on, there is no press feedback at all.",
          },
        ],
        probe: { selector: "[data-demo='press'][data-slot='button']", properties: ["transform", "translate", "scale"] },
      },
      {
        id: "B1-toggle-press",
        question: "Should a toggle get the same press feedback as a button?",
        source: "Spec §6.2 decides press for Button only; stock Toggle has no press feedback",
        status: "open",
        pieces: ["toggle", "toggle-group"],
        demo: "toggle-press",
        variants: [
          { id: "a", label: "Stock, none", note: "Toggles don't move while held (shadcn)." },
          { id: "b", label: "Scale 0.97", note: "Toggles and group items scale like buttons, fast tier; none with reduced motion." },
        ],
        probe: { selector: "[data-demo='press'][data-slot='toggle']", properties: ["transform"] },
      },
      {
        id: "B1-weight",
        question: "Which weight do labels on buttons, toggles, badges and keys use?",
        source: "shadcn: font-medium (500). Spec §6.7 (Fluid): 550 is the middle weight. font-semibold (600) is shadcn's heading weight",
        status: "open",
        pieces: ["button", "button-group", "toggle", "toggle-group", "badge", "kbd"],
        demo: "weight",
        variants: [
          { id: "a", label: "Medium 500", note: "Stock font-medium (shadcn)." },
          { id: "b", label: "550", note: "Fluid's middle weight from the type pairing (spec §6.7)." },
          { id: "c", label: "Semibold 600", note: "font-semibold, the weight shadcn uses for titles." },
        ],
        probe: { selector: "[data-slot='button']", properties: ["font-weight"] },
      },
      {
        id: "B1-text",
        question: "Confirm button and toggle labels use the body type role: 13px default, 12px compact.",
        source: "Spec §6.7 (decided): six type roles, no raw text-sm in components; spec §6.4: body text 13 / 12px. shadcn uses text-sm (14px) at every size",
        status: "confirm",
        pieces: ["button", "button-group", "toggle", "toggle-group"],
        demo: "text",
        variants: [
          { id: "a", label: "Stock 14px", note: "text-sm at both sizes (shadcn)." },
          { id: "b", label: "Body role", note: "--fs-body / --lh-body: 13 / 20px default, 12 / 18px compact." },
        ],
        probe: { selector: "[data-slot='button']", properties: ["font-size"] },
      },
      {
        id: "B1-glyph",
        question: "Confirm icons and the spinner follow the size: 16px default, 14px compact.",
        source: "Spec §6.4 (decided): a size sets the icon size (--icon). shadcn draws every glyph at size-4 (16px)",
        status: "confirm",
        pieces: ["button", "toggle", "toggle-group", "spinner"],
        demo: "glyph",
        variants: [
          { id: "a", label: "Stock 16px", note: "Glyphs stay 16px in the 28px compact box (shadcn)." },
          { id: "b", label: "Follows --icon", note: "Glyphs and the spinner are 16px default, 14px compact." },
        ],
        probe: { selector: "[data-slot='spinner']", properties: ["width"] },
      },
      {
        id: "B1-outline",
        question: "What edge does the outline button (and outline toggle) draw?",
        source: "shadcn: border plus shadow-xs, a tinted fill in dark. Variant b extends §6.6's no-drop-shadow principle (only floating things get shadows); c uses Fluid's level-2 surface recipe",
        status: "open",
        pieces: ["button", "button-group", "toggle", "toggle-group"],
        demo: "outline",
        variants: [
          { id: "a", label: "Stock", note: "1px border, shadow-xs, input/30 fill in dark (shadcn)." },
          { id: "b", label: "Border only", note: "The same border with no shadow and no dark fill." },
          { id: "c", label: "Surface edge", note: "No border: the Fluid level-2 shadow recipe on surface-2 draws the edge." },
        ],
        probe: { selector: "[data-slot='button']", properties: ["box-shadow", "border-top-width"] },
      },
      {
        id: "B1-group-spacing",
        question: "Do toggle groups sit as separate gapped items or one joined bar?",
        source: "shadcn supports both through ToggleGroup's spacing prop: 2 (gapped, the stock default) or 0 (joined)",
        status: "open",
        pieces: ["toggle-group"],
        demo: "group-spacing",
        variants: [
          { id: "a", label: "Stock gapped", note: "spacing={2}: items 8px apart, each with its own corners (shadcn default)." },
          { id: "b", label: "Joined", note: "spacing={0}: one bar, shared edges, rounded only at the ends." },
        ],
        probe: { selector: "[data-slot='toggle-group']", properties: ["column-gap"] },
      },
      {
        id: "B1-chip",
        question: "Confirm badges scale with the size. Should keys (Kbd) scale with them?",
        source: "Spec §6.4 (decided): badges are scaled by size; the body line is 20px default, 18px compact. Kbd has no ruling. shadcn: fixed h-5 (20px) and text-xs for both",
        status: "confirm",
        pieces: ["badge", "kbd"],
        demo: "chip",
        variants: [
          { id: "a", label: "Stock fixed", note: "Badges and keys 20px tall with 12px text at both sizes (shadcn)." },
          { id: "b", label: "Badges scale, keys fixed", note: "Badges take --lh-body (20 / 18px) and --fs-caption (12 / 11px); Kbd stays stock." },
          { id: "c", label: "Both scale", note: "Badges and keys take --lh-body and --fs-caption." },
        ],
        note: "Only Kbd is open here: reply c to scale keys too. No reply lands b (badges scale, keys stay stock).",
        probe: { selector: "[data-slot='badge'], [data-slot='kbd']", properties: ["height"] },
      },
      {
        id: "B1-toggle-on",
        question: "Confirm a pressed toggle shows the --selected overlay on its surface.",
        source: "Spec §6.6 (decided): hover and selected are overlays (--hover, --selected) on the current level. shadcn fills with bg-muted",
        status: "confirm",
        pieces: ["toggle", "toggle-group"],
        demo: "toggle-on",
        variants: [
          { id: "a", label: "Stock muted", note: "Pressed fills with --muted (shadcn)." },
          { id: "b", label: "Selected tint", note: "Pressed gains the --selected ink tint (7% light / 10% dark)." },
        ],
        note: "Not drawn: shadcn's earlier style filled pressed toggles with --accent. Ask if you want it shown.",
        probe: { selector: "[data-slot='toggle'][aria-pressed='true']", properties: ["background-color", "background-image"] },
      },
    ],
  },
};
