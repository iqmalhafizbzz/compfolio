import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

/** One search keyword: an alternative name people search for, lowercase and trimmed. */
const Keyword = z
  .string()
  .min(1, "a keyword is empty")
  .refine((k) => k === k.trim(), "a keyword must be trimmed (no leading or trailing spaces)")
  .refine((k) => k === k.toLowerCase(), "a keyword must be lowercase");

const Keywords = z.array(Keyword).superRefine((list, ctx) => {
  const twice = list.filter((k, i) => list.indexOf(k) !== i);
  if (twice.length) ctx.addIssue({ code: "custom", message: `keyword listed more than once: ${[...new Set(twice)].join(", ")}` });
});

export const MetaSchema = z.object({
  name: z.string(),
  layer: z.enum(["system", "ui", "composite"]),
  status: z.enum(["stock", "personalised", "experimental", "deprecated"]),
  description: z.string(),
  deps: z.array(z.string()),
  registryDeps: z.array(z.string()),
  upstream: z.object({ source: z.literal("shadcn"), version: z.string(), hash: z.string() }).nullable(),
  files: z.array(z.object({ path: z.string(), type: z.string(), target: z.string() })),
  lintExempt: z.array(z.string()),
  figmaUrl: z.string().nullable(),
  codeConnect: z.unknown().nullable(),
  links: z.record(z.string(), z.string()).optional(),
  /** shadcn's registry-item field: the user section (an id in sections.json) a piece you made shows under. */
  categories: z.array(z.string()).optional(),
  /** shadcn's free-form registry-item field. Compfolio reads `keywords` (alternative names for search); other fields pass through. */
  meta: z.looseObject({ keywords: Keywords.optional() }).optional(),
});

export type Meta = z.infer<typeof MetaSchema>;

export function readMeta(dir: string): Meta {
  const file = join(dir, "meta.json");
  try {
    return MetaSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  } catch (err) {
    const detail = err instanceof z.ZodError ? z.prettifyError(err) : (err as Error).message;
    throw new Error(`Invalid meta.json in ${dir}:\n${detail}`);
  }
}

const PIECE_ROOTS = ["system", "ui", "composites"];

export function listPieceDirs(root: string): string[] {
  const dirs: string[] = [];
  for (const group of PIECE_ROOTS) {
    const base = join(root, group);
    if (!existsSync(base)) continue;
    for (const entry of readdirSync(base).sort()) {
      const dir = join(base, entry);
      if (statSync(dir).isDirectory() && existsSync(join(dir, "meta.json"))) dirs.push(dir);
    }
  }
  return dirs;
}
