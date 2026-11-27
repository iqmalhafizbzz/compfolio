"use client";

import * as React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { tabFromHash, type PieceTab } from "../lib/piece-tab";

const LABELS: Record<PieceTab, string> = { playground: "Playground", api: "API", rules: "Rules" };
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
  const active = tabFromHash(hash, tabs);
  const select = (next: PieceTab) => {
    if (next === active) return;
    window.history.pushState(null, "", `#${next}`);
    window.dispatchEvent(new Event(HASH_EVENT));
  };
  if (tabs.length === 1) return <ActiveTab.Provider value={active}>{panels[active]}</ActiveTab.Provider>;
  return (
    <ActiveTab.Provider value={active}>
      <Tabs value={active} onValueChange={(v) => select(v as PieceTab)} className="flex-col gap-4">
        <TabsList aria-label="Piece">
          {tabs.map((t) => (
            <TabsTrigger key={t} value={t}>
              {LABELS[t]}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((t) => (
          <TabsContent key={t} value={t} keepMounted>
            {panels[t]}
          </TabsContent>
        ))}
      </Tabs>
    </ActiveTab.Provider>
  );
}
