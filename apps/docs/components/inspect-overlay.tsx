"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { describeElement, type ElementInfo } from "../lib/inspect";

type Box = { id: number; slot: string; top: number; left: number; width: number; height: number; info: ElementInfo };

/**
 * Inspect: outlines every `[data-slot]` inside `root` with its slot name and, for the hovered or focused slot, lists
 * its `cn-*` hooks and their token classes. Outlines are decorative (`aria-hidden`, no pointer events); each slot's
 * label is a real button so Tab cycles the slots, and the details live in a labelled live region.
 * Render it inside a positioned container; the layer fills that container.
 */
export function InspectOverlay({
  root,
  panelHost,
  onClose,
}: {
  root: HTMLElement | null;
  /** Where the details panel renders (after the preview, so the layer can sit before it in tab order). */
  panelHost: HTMLElement | null;
  /** Escape on a slot label: switch Inspect off. */
  onClose: () => void;
}) {
  const layer = React.useRef<HTMLDivElement>(null);
  const [map, setMap] = React.useState<Record<string, string> | null>(null);
  const [boxes, setBoxes] = React.useState<Box[]>([]);
  const [hover, setHover] = React.useState<number | null>(null);
  const [focus, setFocus] = React.useState<number | null>(null);
  // Stable ids per element, so a focused label survives re-measuring.
  const ids = React.useRef({ next: 0, map: new WeakMap<Element, number>() });
  const idOf = (el: Element) => {
    let id = ids.current.map.get(el);
    if (id === undefined) ids.current.map.set(el, (id = ids.current.next++));
    return id;
  };
  const elements = React.useRef<HTMLElement[]>([]);

  React.useEffect(() => {
    let live = true;
    import("../lib/generated/style-map").then((m) => live && setMap(m.STYLE_MAP));
    return () => {
      live = false;
    };
  }, []);

  React.useEffect(() => {
    if (!root || !map) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const origin = layer.current?.getBoundingClientRect();
      if (!origin) return;
      const els = [...root.querySelectorAll<HTMLElement>("[data-slot]")];
      elements.current = els;
      setBoxes(
        els.flatMap((el) => {
          const id = idOf(el);
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return [];
          const slot = el.dataset.slot ?? "";
          return [{ id, slot, top: r.top - origin.top, left: r.left - origin.left, width: r.width, height: r.height, info: describeElement(el.getAttribute("class") ?? "", slot, map) }];
        }),
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    const resize = new ResizeObserver(schedule);
    resize.observe(root);
    if (layer.current) resize.observe(layer.current);
    elements.current.forEach((el) => resize.observe(el));
    const mutation = new MutationObserver(schedule);
    mutation.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
    window.addEventListener("resize", schedule);
    const over = (e: PointerEvent) => {
      const slot = (e.target as Element | null)?.closest("[data-slot]");
      setHover(slot && elements.current.includes(slot as HTMLElement) ? idOf(slot) : null);
    };
    const leave = () => setHover(null);
    root.addEventListener("pointermove", over);
    root.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutation.disconnect();
      window.removeEventListener("resize", schedule);
      root.removeEventListener("pointermove", over);
      root.removeEventListener("pointerleave", leave);
    };
  }, [root, map]);

  // Escape on a focused slot label switches Inspect off (a native listener: the layer is not itself interactive).
  React.useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [onClose]);

  const shown = boxes.find((b) => b.id === hover) ?? boxes.find((b) => b.id === focus);
  const focused = boxes.find((b) => b.id === focus);
  const summary = (b: Box) =>
    `${b.slot}: ${b.info.hooks.map((h) => `${h.hook} ${h.classes.join(" ") || "no token classes"}`).join("; ") || "no hooks"}`;
  return (
    <>
      <div
        ref={layer}
        data-inspect-layer
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      >
        {boxes.map((b) => (
          <div
            key={b.id}
            aria-hidden="true"
            data-inspect-outline
            style={{ top: b.top, left: b.left, width: b.width, height: b.height }}
            className={`absolute border border-dashed ${shown?.id === b.id ? "border-ring border-solid" : "border-ring/50"}`}
          />
        ))}
        {boxes.map((b) => (
          <button
            key={b.id}
            type="button"
            data-inspect-slot={b.slot}
            aria-label={`Inspect slot ${b.slot}`}
            onFocus={() => setFocus(b.id)}
            onBlur={() => setFocus((f) => (f === b.id ? null : f))}
            onPointerEnter={() => setHover(b.id)}
            onPointerLeave={() => setHover(null)}
            style={{ top: b.top, left: b.left }}
            // Flush to the top edge there is no room above the box, so the label goes inside it.
            className={`bg-background text-foreground focus-visible:ring-ring pointer-events-auto absolute max-w-full truncate rounded-sm border px-1 text-[10px] leading-4 focus-visible:ring-2 focus-visible:outline-none ${b.top < 18 ? "" : "-translate-y-full"}`}
          >
            {b.slot}
          </button>
        ))}
      </div>
      {panelHost &&
        createPortal(
          <>
            <div role="region" aria-label="Inspect details" data-inspect-details className="min-h-28 rounded-lg border p-3 text-xs">
              {shown ? (
                <>
                  <p className="font-medium">{shown.slot}</p>
                  <dl className="mt-1 flex flex-col gap-1">
                    {shown.info.hooks.length === 0 && <dd className="text-muted-foreground">No hooks on this element</dd>}
                    {shown.info.hooks.map((h) => (
                      <div key={h.hook}>
                        <dt className="font-mono">{h.hook}</dt>
                        <dd className="text-muted-foreground font-mono break-words">{h.classes.join(" ") || "no token classes"}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <p className="text-muted-foreground">Hover a slot, or Tab to one, to see its hooks and token classes.</p>
              )}
            </div>
            {/* Announced for keyboard focus only; hover changes stay silent. */}
            <p aria-live="polite" data-inspect-live className="sr-only">
              {focused ? summary(focused) : ""}
            </p>
          </>,
          panelHost,
        )}
    </>
  );
}
