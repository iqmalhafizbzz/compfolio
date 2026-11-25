import Link from "next/link";
import { examples } from "../lib/examples-index";

const LAYERS = ["system", "ui", "composite"];

export default function Home() {
  const entries = Object.entries(examples);
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-10 p-6">
      {LAYERS.map((layer) => {
        const items = entries.filter(([, e]) => e.layer === layer);
        if (!items.length) return null;
        return (
          <section key={layer} data-layer={layer}>
            <h2 className="mb-3 text-sm font-medium capitalize">
              {layer} <span className="text-muted-foreground">({items.length})</span>
            </h2>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
              {items.map(([name, e]) => (
                <li key={name} className="flex items-baseline justify-between gap-2">
                  <Link href={`/c/${name}`} className="hover:underline">
                    {name}
                  </Link>
                  <span className="text-muted-foreground text-xs">{e.status}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}
