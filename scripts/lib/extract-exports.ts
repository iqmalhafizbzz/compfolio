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
    // Only declarations carrying their own `export` keyword count; `export { H }` lists are skipped.
    if (Node.isFunctionDeclaration(statement)) {
      const name = statement.getName();
      if (!statement.hasExportKeyword() || !name || statement.isOverload()) continue;
      const first = statement.getOverloads()[0] ?? statement;
      out.push({ name, code: text.slice(first.getStart(true), statement.getEnd()) });
    } else if (Node.isVariableStatement(statement) && statement.hasExportKeyword()) {
      // Multi-declarator statements share their whole statement text.
      const code = slice(statement);
      for (const d of statement.getDeclarations()) for (const name of boundNames(d.getNameNode())) out.push({ name, code });
    }
  }
  return out;
}

/** Identifier names bound by a declaration name, including destructuring patterns. */
function boundNames(node: Node): string[] {
  if (Node.isIdentifier(node)) return [node.getText()];
  if (Node.isObjectBindingPattern(node) || Node.isArrayBindingPattern(node)) {
    return node.getElements().flatMap((el) => (Node.isBindingElement(el) ? boundNames(el.getNameNode()) : []));
  }
  return [];
}
