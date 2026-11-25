const clamp = (n: number) => Math.min(6, n);

/** Shifts every Markdown ATX heading down by `by` levels (capped at h6), leaving fenced code blocks untouched. */
export function demoteMarkdown(md: string, by = 2): string {
  let fence: string | null = null;
  return md
    .split("\n")
    .map((line) => {
      const f = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
      if (f) {
        if (fence === null) fence = f[1][0];
        else if (f[1][0] === fence) fence = null;
        return line;
      }
      if (fence !== null) return line;
      const h = /^(#{1,6})(\s.*|)$/.exec(line);
      return h ? "#".repeat(clamp(h[1].length + by)) + h[2] : line;
    })
    .join("\n");
}

/** Shifts every h1-h6 tag in rendered HTML down by `by` levels (capped at h6). */
export function demoteHtml(html: string, by = 2): string {
  return html.replace(/<(\/?)h([1-6])(?=[\s>])/g, (_m, slash: string, n: string) => `<${slash}h${clamp(Number(n) + by)}`);
}
