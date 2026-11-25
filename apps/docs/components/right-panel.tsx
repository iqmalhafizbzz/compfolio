"use client";

import * as React from "react";
import { createPortal } from "react-dom";

type Slot = "top" | "page";
type Targets = Record<Slot, HTMLElement | null>;

const RightPanelSlot = React.createContext<{
  targets: Targets;
  register: (slot: Slot, el: HTMLElement | null) => void;
} | null>(null);

export function RightPanelProvider({ children }: { children: React.ReactNode }) {
  const [targets, setTargets] = React.useState<Targets>({ top: null, page: null });
  const register = React.useCallback(
    (slot: Slot, el: HTMLElement | null) => setTargets((prev) => (prev[slot] === el ? prev : { ...prev, [slot]: el })),
    [],
  );
  const value = React.useMemo(() => ({ targets, register }), [targets, register]);
  return <RightPanelSlot.Provider value={value}>{children}</RightPanelSlot.Provider>;
}

/** Right column. `top` is global (Task 7); `page` is filled per page (Task 6) through `RightPanelPortal`. */
export function RightPanel() {
  const ctx = React.useContext(RightPanelSlot);
  if (!ctx) throw new Error("RightPanel must be inside RightPanelProvider");
  const { register } = ctx;
  const topRef = React.useCallback((el: HTMLElement | null) => register("top", el), [register]);
  const pageRef = React.useCallback((el: HTMLElement | null) => register("page", el), [register]);
  return (
    <aside aria-label="Page controls" className="flex flex-col gap-6 border-t p-6 lg:w-70 lg:shrink-0 lg:border-t-0 lg:border-l">
      <div data-slot="top" ref={topRef} />
      <div data-slot="page" ref={pageRef} />
    </aside>
  );
}

/** Renders its children into one of the right panel's slots. */
export function RightPanelPortal({ slot, children }: { slot: Slot; children: React.ReactNode }) {
  const ctx = React.useContext(RightPanelSlot);
  const target = ctx?.targets[slot];
  return target ? createPortal(children, target) : null;
}
