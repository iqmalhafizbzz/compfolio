import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { rulesPage } from "../../lib/generated/rules-page";
import { LINT_INTRO } from "../../lib/lint-intro";

export const dynamic = "force-static";

export const metadata = { title: "Rules" };

const PROSE =
  "flex flex-col gap-3 text-sm [&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_h3]:text-base [&_h3]:font-semibold [&_h4]:font-medium [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5";

function Prose({ html }: { html: string }) {
  return <div className={PROSE} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function RulesPage() {
  return (
    <main className="flex flex-col gap-6 p-6 text-sm">
      <h1 className="text-2xl font-semibold">Rules</h1>
      <section className="flex flex-col gap-3" aria-labelledby="layers">
        <h2 id="layers" className="text-lg font-medium">How rules layer</h2>
        <Prose html={rulesPage.layersHtml} />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="global">
        <h2 id="global" className="text-lg font-medium">Global rules</h2>
        <Prose html={rulesPage.globalHtml} />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="motion">
        <h2 id="motion" className="text-lg font-medium">Motion</h2>
        <Prose html={rulesPage.motionHtml} />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="lint">
        <h2 id="lint" className="text-lg font-medium">Lint rules</h2>
        <p>
          {LINT_INTRO.split("`").map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))}
        </p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rule</TableHead>
              <TableHead>Message</TableHead>
              <TableHead>Your projects</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rulesPage.lint.map((row, i) => (
              <TableRow key={i}>
                <TableCell>
                  <code>{row.rule}</code>
                </TableCell>
                <TableCell className="whitespace-normal">{row.message}</TableCell>
                <TableCell>{row.yours ? <>
                      <span aria-hidden="true">✓</span>
                      <span className="sr-only">Yes</span>
                    </> : null}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </main>
  );
}
