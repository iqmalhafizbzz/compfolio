import { Node, Project } from "ts-morph";

export type ExtractedExport = { name: string; code: string };

/** Every exported function and const in `source`, in declaration order, with its exact source text. */
export function extractExports(source: string, fileName: string): ExtractedExport[] {
  const project = new Project({ useInMemoryFileSystem: true, skipAddingFilesFromTsConfig: true });
  const file = project.createSourceFile(fileName, source, { overwrite: true });
  const text = file.getFullText();
  const slice = (node: { getStart(includeJsDoc?: boolean): number; getEnd(): number }) =>
    text.slice(node.getStart(true), node.getEnd());

  const out: ExtractedExport[] = [];
  for (const statement of file.getStatements()) {
    if (Node.isFunctionDeclaration(statement)) {
      const name = statement.getName();
      if (statement.isExported() && name) out.push({ name, code: slice(statement) });
    } else if (Node.isVariableStatement(statement) && statement.isExported()) {
      const code = slice(statement);
      for (const d of statement.getDeclarations()) out.push({ name: d.getName(), code });
    }
  }
  return out;
}
