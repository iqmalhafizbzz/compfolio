import { readFile } from "node:fs/promises";
import path from "node:path";
import { marked } from "marked";

export const metadata = { title: "Changelog" };

export default async function Changelog() {
  const md = await readFile(path.join(process.cwd(), "../../CHANGELOG.md"), "utf8");
  const html = await marked.parse(md);
  return (
    <main
      className="flex flex-col gap-3 p-6 text-sm [&_a]:underline [&_h1]:text-lg [&_h1]:font-medium [&_h2]:mt-4 [&_h2]:text-base [&_h2]:font-medium [&_li]:ml-5 [&_li]:list-disc [&_p]:leading-relaxed"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
