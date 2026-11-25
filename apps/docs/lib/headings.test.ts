import { describe, expect, it } from "vitest";
import { demoteHtml, demoteMarkdown } from "./headings";

describe("demoteMarkdown", () => {
  it("shifts headings by two and caps at h6", () => {
    expect(demoteMarkdown("# A\n\n## Links\n\n##### E\n###### F")).toBe("### A\n\n#### Links\n\n###### E\n###### F");
  });
  it("leaves fenced code untouched", () => {
    const md = "## Use\n\n```bash\n# comment\n## also\n```\n\n# After";
    expect(demoteMarkdown(md)).toBe("#### Use\n\n```bash\n# comment\n## also\n```\n\n### After");
  });
  it("does not touch hashtags without a space", () => {
    expect(demoteMarkdown("#tag")).toBe("#tag");
  });
});

describe("demoteHtml", () => {
  it("shifts tags, keeps attributes, caps at 6", () => {
    expect(demoteHtml('<h1>A</h1><h2 id="x">B</h2><h5>C</h5>')).toBe('<h3>A</h3><h4 id="x">B</h4><h6>C</h6>');
  });
});
