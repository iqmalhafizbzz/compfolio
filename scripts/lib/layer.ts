import type { Meta } from "./meta";

const UI_PIECE = /^@\/components\/ui\//;
const SYSTEM_PIECE = /^@\/(lib|hooks)\//;

/**
 * The layer a piece's imports give it (spec §8.2): imports a ui piece -> composite; imports System pieces only -> ui;
 * imports nothing from System or ui -> system. `imports` are module specifiers, without the piece's own modules.
 */
export function deriveLayer(imports: string[]): Meta["layer"] {
  if (imports.some((s) => UI_PIECE.test(s))) return "composite";
  if (imports.some((s) => SYSTEM_PIECE.test(s))) return "ui";
  return "system";
}

/** "this piece imports …, so its layer is …", naming the imports that decide it. */
export function layerReason(imports: string[]): string {
  const layer = deriveLayer(imports);
  const deciding = imports.filter((s) => (layer === "composite" ? UI_PIECE : SYSTEM_PIECE).test(s));
  const what = layer === "system" ? "nothing from System or ui" : [...new Set(deciding)].join(", ");
  return `this piece imports ${what}, so its layer is ${layer}`;
}
