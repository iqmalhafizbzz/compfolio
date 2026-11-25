import { notFound } from "next/navigation";
import { examples } from "../../../lib/examples-index";

export default async function ComponentPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const entry = Object.hasOwn(examples, name) ? examples[name] : undefined;
  if (!entry) notFound();
  const mod = await entry.load();
  return (
    <main className="flex flex-col gap-12 p-6">
      <h1 className="text-lg font-medium">{name}</h1>
      {Object.entries(mod).map(([exportName, Component]) => (
        <section key={exportName} data-example={exportName} className="flex flex-col gap-2">
          <h2 className="text-muted-foreground text-xs">{exportName}</h2>
          <Component />
        </section>
      ))}
    </main>
  );
}
