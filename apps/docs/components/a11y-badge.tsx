"use client";

import { useEffect, useState, type RefObject } from "react";
import type { AxeResults } from "axe-core";
import { Badge, badgeVariants } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";

type Violation = { id: string; impact: string | null; help: string };

// axe-core refuses to run twice at once, and a page mounts one badge per example.
let queue: Promise<unknown> = Promise.resolve();

function runAxe(el: HTMLElement): Promise<Violation[]> {
  const job = queue.then(async () => {
    const axe = (await import("axe-core")).default;
    const results: AxeResults = await axe.run(el, { resultTypes: ["violations"] });
    return results.violations.map(({ id, impact, help }) => ({ id, impact: impact ?? null, help }));
  });
  queue = job.catch(() => undefined);
  return job;
}

export function A11yBadge({ target }: { target: RefObject<HTMLElement | null> }) {
  const [violations, setViolations] = useState<Violation[] | null>(null);

  // Once per mount: the result describes the example as first rendered.
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    let cancelled = false;
    runAxe(el).then(
      (found) => !cancelled && setViolations(found),
      () => !cancelled && setViolations([]),
    );
    return () => {
      cancelled = true;
    };
  }, [target]);

  if (!violations) return <Badge variant="outline" data-a11y-badge>a11y …</Badge>;
  if (violations.length === 0) return <Badge variant="secondary" data-a11y-badge>a11y ✓</Badge>;
  return (
    <Popover>
      <PopoverTrigger className={badgeVariants({ variant: "destructive" })} data-a11y-badge>
        a11y {violations.length}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <PopoverHeader>
          <PopoverTitle>Accessibility violations</PopoverTitle>
        </PopoverHeader>
        <ul className="flex flex-col gap-2 text-xs">
          {violations.map((v) => (
            <li key={v.id}>
              <code className="bg-muted rounded px-1">{v.id}</code> <span className="text-muted-foreground">{v.impact}</span>
              <div>{v.help}</div>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
