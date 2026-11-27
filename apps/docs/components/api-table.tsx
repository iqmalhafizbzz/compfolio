import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ComponentDoc } from "../lib/generated/props";

export function ApiTable({ doc }: { doc: ComponentDoc }) {
  return (
    <section id="api-table" className="flex flex-col gap-2">
      <h2 className="text-lg font-medium">API</h2>
      {doc.props.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Prop</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Default</TableHead>
              <TableHead>Required</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {doc.props.map((p) => (
              <TableRow key={p.name} data-prop={p.name}>
                <TableCell className="font-mono text-xs">{p.name}</TableCell>
                <TableCell className="font-mono text-xs whitespace-normal">{p.type}</TableCell>
                <TableCell className="font-mono text-xs">{p.defaultValue ?? "-"}</TableCell>
                <TableCell>{p.required ? "Yes" : "No"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="text-muted-foreground text-sm">No props of its own.</p>
      )}
      {doc.inherits?.kind === "element" ? (
        <p className="text-muted-foreground text-sm">+ all &lt;{doc.inherits.name}&gt; props</p>
      ) : doc.inherits?.kind === "base-ui" ? (
        <p className="text-muted-foreground text-sm">+ all Base UI {doc.inherits.name} props</p>
      ) : null}
    </section>
  );
}
