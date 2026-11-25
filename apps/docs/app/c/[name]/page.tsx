import { notFound } from "next/navigation";
import { ExampleBlock } from "../../../components/example-block";
import { InstallBlock } from "../../../components/install-block";
import { PieceHeader } from "../../../components/piece-header";
import { pieces } from "../../../lib/generated/docs-data";
import { examples } from "../../../lib/examples-index";

export default async function ComponentPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const entry = Object.hasOwn(examples, name) ? examples[name] : undefined;
  const piece = Object.hasOwn(pieces, name) ? pieces[name] : undefined;
  if (!entry || !piece) notFound();
  const mod = await entry.load();
  const neighbour = (n: string | null) => (n ? { name: n, title: pieces[n].title } : null);
  return (
    <main className="flex flex-col gap-10 p-6">
      <PieceHeader
        title={piece.title}
        description={piece.description}
        layer={piece.layer}
        status={piece.status}
        figmaUrl={piece.figmaUrl}
        links={piece.links}
        prev={neighbour(piece.prev)}
        next={neighbour(piece.next)}
      />
      <InstallBlock name={piece.name} title={piece.title} />
      {Object.entries(mod).map(([exportName, Component]) => {
        const ex = piece.examples.find((e) => e.name === exportName);
        return (
          <ExampleBlock key={exportName} exampleName={exportName} title={ex?.title ?? exportName} code={ex?.code ?? ""}>
            <Component />
          </ExampleBlock>
        );
      })}
      <section id="agent-rules" className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Agent rules</h2>
        <div
          className="flex flex-col gap-3 text-sm [&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_h3]:text-base [&_h3]:font-semibold [&_h2]:font-medium [&_ul]:list-disc [&_ul]:pl-5"
          dangerouslySetInnerHTML={{ __html: piece.agentsHtml.replace(/<(\/?)h1>/g, "<$1h3>") }}
        />
      </section>
    </main>
  );
}
