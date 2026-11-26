import { demoteMarkdown } from "../../../apps/docs/lib/headings";
import type { RuleLayer } from "./sources/types";

/** Concatenates rule layers in the given order, each under a `## <label> (from <source>)` heading with its own headings nested below it. */
export function mergeRules(layers: RuleLayer[]): string {
  return layers
    .filter((l) => l.markdown.trim() !== "")
    .map((l) => `## ${l.label} (from ${l.source})\n\n${demoteMarkdown(l.markdown.trim())}\n`)
    .join("\n");
}

/** Returns the `## <heading>` sections of `markdown` with the given titles, in the order asked, skipping any that are missing. */
export function extractSections(markdown: string, titles: string[]): string[] {
  const sections = new Map<string, string[]>();
  let current: string[] | null = null;
  let fence = false;
  for (const line of markdown.split("\n")) {
    if (/^\s{0,3}(`{3,}|~{3,})/.test(line)) fence = !fence;
    const h = fence ? null : /^## (.+?)\s*$/.exec(line);
    if (h) {
      current = [line];
      sections.set(h[1], current);
    } else if (!fence && /^# /.test(line)) {
      current = null;
    } else current?.push(line);
  }
  return titles.flatMap((t) => {
    const lines = sections.get(t);
    return lines ? [lines.join("\n").trim()] : [];
  });
}
