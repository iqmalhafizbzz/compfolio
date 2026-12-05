import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SizeProvider } from "@/lib/size-context";
import { Badge } from "@/components/ui/badge";
import { OptionDemo } from "../../../components/option-demos";
import { noReplyVariant, optionBatches, type OptionDecision } from "../../../lib/options";
import "./options.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(optionBatches).map((batch) => ({ batch }));
}

export async function generateMetadata({ params }: { params: Promise<{ batch: string }> }): Promise<Metadata> {
  const { batch } = await params;
  // A preview page for picking a look: kept out of search engines as well as the site's own nav and search.
  return Object.hasOwn(optionBatches, batch)
    ? { title: `${optionBatches[batch].title} options`, robots: { index: false, follow: false } }
    : {};
}

const THEMES = ["light", "dark"] as const;
const SIZES = ["default", "compact"] as const;

function Decision({ decision }: { decision: OptionDecision }) {
  const headingId = `decision-${decision.id}`;
  return (
    <section data-decision={decision.id} aria-labelledby={headingId} className="flex flex-col gap-4 border-t pt-6">
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="flex flex-wrap items-center gap-2 text-lg font-medium">
          <code className="bg-muted rounded px-1 text-base">{decision.id}</code>
          {decision.status === "confirm" ? <Badge variant="outline">Confirm</Badge> : null}
        </h2>
        <p>{decision.question}</p>
        <p className="text-muted-foreground">
          Source: {decision.source}. Pieces: {decision.pieces.join(", ")}.
        </p>
        <p data-testid="no-reply">
          No reply: <code className="bg-muted rounded px-1">{noReplyVariant(decision)}</code>
          {decision.status === "confirm" ? " (decided in the spec)" : " (stock)"}.
        </p>
      </div>
      {decision.variants.map((variant) => (
        <div key={variant.id} className="flex flex-col gap-2">
          <h3 className="font-medium">
            <code className="bg-muted rounded px-1">{variant.id}</code> {variant.label}
          </h3>
          <p className="text-muted-foreground">{variant.note}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {THEMES.flatMap((theme) =>
              SIZES.map((size) => (
                <div
                  key={`${theme}-${size}`}
                  data-option={decision.id}
                  data-variant={variant.id}
                  data-theme={theme}
                  data-cell-size={size}
                  className={`${theme} bg-background text-foreground flex min-w-0 flex-col gap-2 rounded-lg border p-3`}
                >
                  <span className="text-muted-foreground text-xs">
                    {theme} · {size}
                  </span>
                  <SizeProvider size={size}>
                    <div className="flex flex-col gap-2">
                      <OptionDemo kind={decision.demo} variant={variant.id} />
                    </div>
                  </SizeProvider>
                </div>
              )),
            )}
          </div>
        </div>
      ))}
      {decision.note ? <p className="text-muted-foreground">{decision.note}</p> : null}
    </section>
  );
}

export default async function OptionsPage({ params }: { params: Promise<{ batch: string }> }) {
  const { batch } = await params;
  const board = Object.hasOwn(optionBatches, batch) ? optionBatches[batch] : undefined;
  if (!board) notFound();
  const [first, second] = board.decisions;
  return (
    <main className="flex flex-col gap-8 p-6 text-sm">
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold">{board.title} options</h1>
        <p className="text-muted-foreground">
          Pieces: {board.pieces.join(", ")}. Compact needs a mouse; on touch it shows default.
        </p>
        <div data-testid="options-instructions" className="bg-muted flex flex-col gap-2 rounded-lg p-4">
          <p>
            Reply with your picks, one per decision, like{" "}
            <code className="bg-background rounded px-1">
              {first.id}: b, {second.id}: a
            </code>
            . Anything you don&apos;t pick stays stock (variant a), except items marked Confirm: those are already
            decided in the spec, so no reply means the decided look (b) lands and a pick of a keeps stock.
          </p>
          <p>
            Every variant renders the real components in light and dark at default and compact size. The variant styles
            are previews only: nothing changes in the components until you pick.
          </p>
        </div>
      </header>
      {board.decisions.map((decision) => (
        <Decision key={decision.id} decision={decision} />
      ))}
    </main>
  );
}
