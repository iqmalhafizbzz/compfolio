import Link from "next/link";
import { nav, pieces } from "../lib/generated/docs-data";

export default function Introduction() {
  return (
    <main className="flex flex-col gap-8 p-6">
      <h1 className="text-lg font-medium">Introduction</h1>
      <p className="text-sm">
        Compfolio is a personal base of customised shadcn components plus the agent notes that go with them, in one repo. shadcn provides
        the structure; the look comes from Compfolio&apos;s own System. Every page here is generated from the component folders.
      </p>
      {nav.map((group) => (
        <section key={group.layer} data-layer={group.layer} className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">
            {group.label} <span className="text-muted-foreground">({group.items.length})</span>
          </h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
            {group.items.map((item) => (
              <li key={item.name}>
                <Link href={`/c/${item.name}`} className="hover:underline" title={pieces[item.name]?.description}>
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
