import Link from "next/link";
import { Badge } from "@/components/ui/badge";

type Neighbour = { name: string; title: string } | null;

export function PieceHeader({
  title,
  description,
  layer,
  status,
  figmaUrl,
  links,
  prev,
  next,
  markdownHref,
}: {
  title: string;
  description: string;
  layer: string;
  status: string;
  figmaUrl: string | null;
  links: Record<string, string>;
  prev: Neighbour;
  next: Neighbour;
  markdownHref: string;
}) {
  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <Badge variant="secondary">{layer}</Badge>
        <Badge variant="outline">{status}</Badge>
      </div>
      <p className="text-muted-foreground text-sm">{description}</p>
      <div className="flex flex-wrap gap-4 text-sm underline underline-offset-4">
        {figmaUrl && (
          <a href={figmaUrl} target="_blank" rel="noreferrer">
            View in Figma
          </a>
        )}
        <a href={markdownHref}>View as Markdown</a>
        {Object.entries(links).map(([label, href]) => (
          <a key={label} href={href} target="_blank" rel="noreferrer">
            {label}
          </a>
        ))}
      </div>
      <nav aria-label="Previous and next" className="flex justify-between text-sm">
        {prev ? <Link href={`/c/${prev.name}`}>&larr; {prev.title}</Link> : <span />}
        {next ? <Link href={`/c/${next.name}`}>{next.title} &rarr;</Link> : <span />}
      </nav>
    </header>
  );
}
