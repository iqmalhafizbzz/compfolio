import * as React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiTable } from "../../../components/api-table";
import { ExampleBlock } from "../../../components/example-block";
import { InstallBlock } from "../../../components/install-block";
import { PieceHeader } from "../../../components/piece-header";
import { Playground } from "../../../components/playground";
import { SizeMatrix } from "../../../components/size-matrix";
import { order, pieces } from "../../../lib/generated/docs-data";
import { controllable } from "../../../lib/controllable";
import { props } from "../../../lib/generated/props";
import { examples } from "../../../lib/examples-index";
import { demoteHtml } from "../../../lib/headings";

export function generateStaticParams() {
  return order.map((name) => ({ name }));
}

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const { name } = await params;
  return Object.hasOwn(pieces, name) ? { title: pieces[name].title } : {};
}

export default async function ComponentPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const entry = Object.hasOwn(examples, name) ? examples[name] : undefined;
  const piece = Object.hasOwn(pieces, name) ? pieces[name] : undefined;
  if (!entry || !piece) notFound();
  const mod = await entry.load();
  const dataNames = piece.examples.map((e) => e.name);
  const missing = dataNames.filter((n) => !Object.hasOwn(mod, n));
  const extra = Object.keys(mod).filter((n) => !dataNames.includes(n));
  if (missing.length || extra.length) {
    throw new Error(`Examples mismatch for ${name}: no export for [${missing}], no docs data for [${extra}]`);
  }
  const doc = Object.hasOwn(props, name) ? props[name] : null;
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
      <a className="text-sm underline" href={`/c/${piece.name}.md`}>
        View as Markdown
      </a>
      <InstallBlock name={piece.name} title={piece.title} />
      {doc && doc.playground && doc.props.some(controllable) ? <Playground name={piece.name} title={piece.title} doc={doc} /> : null}
      {piece.examples.map((ex) => {
        const Component = mod[ex.name];
        return (
          <ExampleBlock key={ex.name} exampleName={ex.name} title={ex.title} code={ex.code}>
            <Component />
          </ExampleBlock>
        );
      })}
      {piece.layer === "ui" && piece.examples.length > 0 && doc?.props.some((p) => p.name === "size") ? (
        <SizeMatrix>{React.createElement(mod[piece.examples[0].name])}</SizeMatrix>
      ) : null}
      {doc ? <ApiTable doc={doc} /> : null}
      <section id="agent-rules" className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Agent rules</h2>
        <div
          className="flex flex-col gap-3 text-sm [&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_h3]:text-base [&_h3]:font-semibold [&_h4]:font-medium [&_ul]:list-disc [&_ul]:pl-5"
          dangerouslySetInnerHTML={{ __html: demoteHtml(piece.agentsHtml) }}
        />
      </section>
    </main>
  );
}
