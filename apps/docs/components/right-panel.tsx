"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Slot = "styler" | "controls";
type Targets = Record<Slot, HTMLElement | null>;

const RightPanelSlot = React.createContext<{
  targets: Targets;
  register: (slot: Slot, el: HTMLElement | null) => void;
  /** How many portals are currently filling the Controls slot (0 on the server and on first render). */
  controlsCount: number;
  countControls: (delta: number) => void;
} | null>(null);

export function RightPanelProvider({ children }: { children: React.ReactNode }) {
  const [targets, setTargets] = React.useState<Targets>({ styler: null, controls: null });
  const [controlsCount, setControlsCount] = React.useState(0);
  const register = React.useCallback(
    (slot: Slot, el: HTMLElement | null) => setTargets((prev) => (prev[slot] === el ? prev : { ...prev, [slot]: el })),
    [],
  );
  const countControls = React.useCallback((delta: number) => setControlsCount((n) => n + delta), []);
  const value = React.useMemo(() => ({ targets, register, controlsCount, countControls }), [targets, register, controlsCount, countControls]);
  return <RightPanelSlot.Provider value={value}>{children}</RightPanelSlot.Provider>;
}

/**
 * Right column: a Styler slot (global) and a Controls slot (filled per page through `RightPanelPortal`). Both slot
 * elements are always mounted so portals always have a target; the tab list only exists while something fills Controls,
 * and then Controls is the selected tab.
 */
export function RightPanel() {
  const ctx = React.useContext(RightPanelSlot);
  if (!ctx) throw new Error("RightPanel must be inside RightPanelProvider");
  const { register, controlsCount } = ctx;
  const hasControls = controlsCount > 0;
  const [tab, setTab] = React.useState<Slot>("styler");
  // Adjust state during render (no effect, so the tab list never paints with Styler selected): Controls is selected
  // only when it newly appears; while it stays present across navigation the user's choice is kept.
  const [hadControls, setHadControls] = React.useState(false);
  if (hasControls !== hadControls) {
    setHadControls(hasControls);
    if (hasControls) setTab("controls");
  }
  const stylerRef = React.useCallback((el: HTMLElement | null) => register("styler", el), [register]);
  const controlsRef = React.useCallback((el: HTMLElement | null) => register("controls", el), [register]);
  return (
    <aside aria-label="Page controls" className="flex flex-col gap-6 border-t p-6 lg:w-70 lg:shrink-0 lg:border-t-0 lg:border-l">
      <Tabs value={hasControls ? tab : "styler"} onValueChange={(v) => setTab(v as Slot)} className="flex-col gap-4">
        {hasControls && (
          <TabsList aria-label="Right panel" className="w-full">
            <TabsTrigger value="styler">Styler</TabsTrigger>
            <TabsTrigger value="controls">Controls</TabsTrigger>
          </TabsList>
        )}
        <TabsContent value="styler" keepMounted>
          <div data-slot="styler" ref={stylerRef} />
        </TabsContent>
        <TabsContent value="controls" keepMounted>
          <div data-slot="controls" ref={controlsRef} />
        </TabsContent>
      </Tabs>
    </aside>
  );
}

/** Renders its children into one of the right panel's slots. */
export function RightPanelPortal({ slot, children }: { slot: Slot; children: React.ReactNode }) {
  const ctx = React.useContext(RightPanelSlot);
  const countControls = ctx?.countControls;
  React.useEffect(() => {
    if (slot !== "controls" || !countControls) return;
    countControls(1);
    return () => countControls(-1);
  }, [slot, countControls]);
  const target = ctx?.targets[slot];
  return target ? createPortal(children, target) : null;
}
