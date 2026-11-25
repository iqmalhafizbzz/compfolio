"use client";

import { useEffect, useState, type RefObject } from "react";
import type { AxeResults } from "axe-core";
import { Badge, badgeVariants } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { useSizeContext } from "@/lib/size-context";

type Violation = { id: string; impact: string | null; help: string };
type State = { status: "running" } | { status: "done"; violations: Violation[] } | { status: "error"; message: string };

const RUN_TIMEOUT_MS = 10_000;
const DEBOUNCE_MS = 300;

// axe-core refuses to run twice at once, and a page mounts one badge per example.
let queue: Promise<unknown> = Promise.resolve();

function runAxe(el: HTMLElement): Promise<Violation[]> {
  const job = queue.then(async () => {
    // Test hook: lets the e2e force a rejected run.
    if ((globalThis as { __a11yForceError?: boolean }).__a11yForceError) throw new Error("forced axe failure");
    const axe = (await import("axe-core")).default;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`axe did not finish within ${RUN_TIMEOUT_MS / 1000}s`)), RUN_TIMEOUT_MS);
    });
    try {
      const results: AxeResults = await Promise.race([axe.run(el, { resultTypes: ["violations"] }), timeout]);
      return results.violations.map(({ id, impact, help }) => ({ id, impact: impact ?? null, help }));
    } finally {
      clearTimeout(timer);
    }
  });
  queue = job.catch(() => undefined);
  return job;
}

/** The shell's theme class on <html>; changes re-run axe because colours (contrast) depend on it. */
function useHtmlClass() {
  const [cls, setCls] = useState("");
  useEffect(() => {
    const read = () => setCls(document.documentElement.className);
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return cls;
}

/** `conditions` is anything about how the example is rendered (viewport, themes); a change re-runs axe. */
export function A11yBadge({ target, conditions }: { target: RefObject<HTMLElement | null>; conditions: string }) {
  const [state, setState] = useState<State>({ status: "running" });
  const { size } = useSizeContext();
  const htmlClass = useHtmlClass();

  useEffect(() => {
    const el = target.current;
    if (!el) return;
    let cancelled = false;
    setState({ status: "running" });
    // Debounced so rapid toggles queue one run, not many.
    const timer = setTimeout(() => {
      runAxe(el).then(
        (violations) => !cancelled && setState({ status: "done", violations }),
        (err) => !cancelled && setState({ status: "error", message: err instanceof Error ? err.message : String(err) }),
      );
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [target, conditions, size, htmlClass]);

  if (state.status === "running") {
    return <Badge variant="outline" data-a11y-badge data-state="running">a11y …</Badge>;
  }
  if (state.status === "done" && state.violations.length === 0) {
    return <Badge variant="secondary" data-a11y-badge data-state="pass">a11y ✓</Badge>;
  }
  const failed = state.status === "error";
  return (
    <Popover>
      <PopoverTrigger
        className={badgeVariants({ variant: failed ? "outline" : "destructive" })}
        data-a11y-badge
        data-state={failed ? "error" : "violations"}
      >
        a11y {failed ? "?" : state.violations.length}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <PopoverHeader>
          <PopoverTitle>{failed ? "Accessibility check failed" : "Accessibility violations"}</PopoverTitle>
        </PopoverHeader>
        {failed ? (
          <p className="text-xs">{state.message}</p>
        ) : (
          <ul className="flex flex-col gap-2 text-xs">
            {state.violations.map((v) => (
              <li key={v.id}>
                <code className="bg-muted rounded px-1">{v.id}</code> <span className="text-muted-foreground">{v.impact}</span>
                <div>{v.help}</div>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
