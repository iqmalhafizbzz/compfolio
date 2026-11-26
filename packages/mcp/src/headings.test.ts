import { expect, it } from "vitest";
import { demoteMarkdown as docs } from "../../../apps/docs/lib/headings";
import { demoteMarkdown } from "./headings";

it("stays identical to the docs app's demoteMarkdown", () => {
  const samples = ["# A\n\n## B\n\ntext", "```md\n# in fence\n```\n# out", "###### six\n#nospace", "~~~\n# x\n```\n# y\n~~~\n# z"];
  for (const s of samples) for (const by of [1, 2, 4]) expect(demoteMarkdown(s, by)).toBe(docs(s, by));
});
