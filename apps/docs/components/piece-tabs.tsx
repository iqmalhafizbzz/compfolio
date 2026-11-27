"use client";

import * as React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { tabFromHash, type PieceTab } from "../lib/piece-tab";

const LABELS: Record<PieceTab, string> = { playground: "Playground", api: "API", rules: "Rules" };
/** Set once the first PieceTabs has hydrated in this browser tab. */
let hydrated = false;
const HASH_EVENT = "piece-tab-change";

/** The tab currently selected on the piece page; panels use it to know whether they are on screen. */
const ActiveTab = React.createContext<PieceTab | null>(null);
export const useActivePieceTab = () => React.useContext(ActiveTab);

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  window.addEventListener(HASH_EVENT, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(HASH_EVENT, onChange);
  };
}

/**
 * Playground / API / Rules. Every panel arrives server-rendered and stays mounted (inactive ones are `hidden`); the
 * selected tab follows the URL hash, and choosing a tab pushes a history entry so Back/Forward walk the tabs.
 */
export function PieceTabs({ tabs, panels }: { tabs: PieceTab[]; panels: Partial<Record<PieceTab, React.ReactNode>> }) {
  // The server (and the first client render) show the first tab; the hash is applied right after hydration.
  const hash = React.useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
  // Panels learn the selection only once it is settled, so nothing (e.g. the Controls tab) reacts to the pre-hash guess.
  // Only the hydrating render has to guess; pages mounted by client navigation read the hash straight away.
  const [ready, setReady] = React.useState(() => hydrated);
  React.useLayoutEffect(() => {
    hydrated = true;
    setReady(true);
  }, []);
  const active = tabFromHash(hash, tabs);
  // The pre-paint script in the layout shows the hashed panel through CSS; hand over to React once it agrees.
  React.useEffect(() => {
    if (!ready || !document.documentElement.dataset.tab) return;
    // Base UI flips each panel's `hidden` a moment after the selection changes; hand over only once the DOM agrees,
    // so the CSS override is never dropped on a frame where two panels (or the wrong one) would show.
    let frame = 0;
    const settle = () => {
      const panels = [...document.querySelectorAll<HTMLElement>("[data-piece-panel]")];
      if (panels.every((el) => el.hidden === (el.dataset.piecePanel !== active))) delete document.documentElement.dataset.tab;
      else frame = requestAnimationFrame(settle);
    };
    settle();
    return () => cancelAnimationFrame(frame);
  }, [ready, active]);
  const select = (next: PieceTab) => {
    if (next === active) return;
    window.history.pushState(null, "", `#${next}`);
    window.dispatchEvent(new Event(HASH_EVENT));
  };
  if (tabs.length === 1) return <ActiveTab.Provider value={ready ? active : null}>{panels[active]}</ActiveTab.Provider>;
  return (
    <ActiveTab.Provider value={ready ? active : null}>
      <Tabs value={active} onValueChange={(v) => select(v as PieceTab)} className="flex-col gap-4">
        <TabsList aria-label="Piece">
          {tabs.map((t) => (
            <TabsTrigger key={t} value={t}>
              {LABELS[t]}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((t) => (
          <TabsContent key={t} value={t} keepMounted data-piece-panel={t}>
            {panels[t]}
          </TabsContent>
        ))}
      </Tabs>
    </ActiveTab.Provider>
  );
}
