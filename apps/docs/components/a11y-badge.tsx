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

// Dev/e2e only: force an error, delay the next run, or shorten the timeout. Stripped from production builds.
type TestHooks = { error?: boolean; delayMs?: number; timeoutMs?: number };
const testHooks = (): TestHooks | undefined =>
  process.env.NODE_ENV !== "production" ? (globalThis as { __a11yTest?: TestHooks }).__a11yTest : undefined;

// axe-core refuses to run twice at once, and a page mounts one badge per example.
// The queue is released when the underlying axe.run settles, not when a badge gives up on it.
let queue: Promise<unknown> = Promise.resolve();

function runAxe(el: HTMLElement): Promise<Violation[]> {
  const previous = queue;
  let release!: () => void;
  queue = new Promise<void>((resolve) => (release = resolve));
  return previous.then(async () => {
    const hooks = testHooks();
    const underlying = (async () => {
      if (hooks?.error) throw new Error("forced axe failure");
      if (hooks?.delayMs) {
        const ms = hooks.delayMs;
        hooks.delayMs = undefined; // delays only the first run
        await new Promise((resolve) => setTimeout(resolve, ms));
      }
      const axe = (await import("axe-core")).default;
      const results: AxeResults = await axe.run(el, { resultTypes: ["violations"] });
      return results.violations.map(({ id, impact, help }) => ({ id, impact: impact ?? null, help }));
    })();
    underlying.then(release, release);
    const limit = hooks?.timeoutMs ?? RUN_TIMEOUT_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`axe did not finish within ${limit / 1000}s`)), limit);
    });
    try {
      return await Promise.race([underlying, timeout]);
    } finally {
      clearTimeout(timer);
    }
  });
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

/** Whether the target takes up space (not inside a hidden tab or view); axe results for hidden content are not meaningful. */
function useRendered(target: RefObject<HTMLElement | null>) {
  const [rendered, setRendered] = useState(false);
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const read = () => setRendered(el.getClientRects().length > 0);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [target]);
  return rendered;
}

/** `conditions` is anything about how the example is rendered (viewport, themes); a change re-runs axe. */
export function A11yBadge({ target, conditions }: { target: RefObject<HTMLElement | null>; conditions: string }) {
  const [state, setState] = useState<State>({ status: "running" });
  const { size } = useSizeContext();
  const htmlClass = useHtmlClass();
  const rendered = useRendered(target);

  useEffect(() => {
    const el = target.current;
    if (!el || !rendered) return;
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
  }, [target, conditions, size, htmlClass, rendered]);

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
