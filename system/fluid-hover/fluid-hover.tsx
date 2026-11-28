"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/** The edges of a rect, in any one coordinate space. `DOMRect` fits. */
export type DOMRectLike = { left: number; top: number; right: number; bottom: number }

/**
 * Index of the rect closest to `point`, measured to each rect's edges (0 when the point is inside).
 * Ties go to the lower index; no rects gives -1.
 */
export function nearestIndex(rects: DOMRectLike[], point: { x: number; y: number }): number {
  let best = -1
  let bestDistance = Infinity
  rects.forEach((r, i) => {
    const dx = Math.max(r.left - point.x, 0, point.x - r.right)
    const dy = Math.max(r.top - point.y, 0, point.y - r.bottom)
    const distance = dx * dx + dy * dy
    if (distance < bestDistance) {
      best = i
      bestDistance = distance
    }
  })
  return best
}

/**
 * What the highlight is doing. `fade` appears or leaves on opacity alone, `slide` moves on the fast spring,
 * `none` snaps (keyboard). Spread onto `<FluidHoverHighlight>`.
 */
export type FluidHoverHighlightProps = {
  "data-state": "visible" | "hidden"
  "data-motion": "fade" | "slide" | "none"
  style: React.CSSProperties
}

export type FluidHover = {
  /**
   * Spread on the container. It must be `relative isolate` so the highlight sits behind the items.
   * `ref` is a callback (a narrower `React.Ref<HTMLElement>`) so it spreads onto any element, `<div>` or `<ul>`.
   */
  containerProps: React.HTMLAttributes<HTMLElement> & { ref: React.RefCallback<HTMLElement> }
  /** Spread on each item, with its position in the list. */
  registerItem: (index: number) => { ref: React.RefCallback<HTMLElement>; onFocus: React.FocusEventHandler }
  /** The item under the highlight, or null when it is hidden. */
  activeIndex: number | null
  highlightProps: FluidHoverHighlightProps
}

type Box = { x: number; y: number; width: number; height: number }
type Source = "pointer" | "keyboard"
type HighlightState = {
  index: number | null
  box: Box
  state: FluidHoverHighlightProps["data-state"]
  motion: FluidHoverHighlightProps["data-motion"]
  /** What placed the highlight; kept apart from `motion` so a resize snap does not turn a mouse placement into a keyboard one. */
  source: Source | null
}

const HIDDEN: HighlightState = { index: null, box: { x: 0, y: 0, width: 0, height: 0 }, state: "hidden", motion: "fade", source: null }

/** `<html data-fluid-hover="off">`: no highlight and no gap routing anywhere. */
const isOff = () => typeof document !== "undefined" && document.documentElement.dataset.fluidHover === "off"

/** The item's box relative to the container's padding box, which is what `absolute top-0 left-0` starts from. */
function measure(container: HTMLElement, item: HTMLElement): Box {
  const c = container.getBoundingClientRect()
  const r = item.getBoundingClientRect()
  return {
    x: r.left - c.left - container.clientLeft + container.scrollLeft,
    y: r.top - c.top - container.clientTop + container.scrollTop,
    width: r.width,
    height: r.height,
  }
}

/** Controls of their own: a press on one of these inside the container is theirs, never a gap press. */
const INTERACTIVE =
  "a, button, input, select, textarea, label, [role=scrollbar], [data-slot=scroll-area-scrollbar], [tabindex], [contenteditable]"

/** Whether `target` is, or sits inside, an interactive element that is itself inside `container`. */
function isInteractiveWithin(target: EventTarget | null, container: Element): boolean {
  if (!(target instanceof Element)) return false
  const hit = target.closest(INTERACTIVE)
  return hit !== null && hit !== container && container.contains(hit)
}

const isHighlight = (target: EventTarget | null) =>
  target instanceof Element && target.getAttribute("data-slot") === "fluid-hover-highlight"
const sameBox = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
const edges = (b: Box): DOMRectLike => ({ left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height })

/**
 * One highlight that follows the mouse across a list's items. Mouse only: touch and pen keep their native
 * behaviour. Keyboard focus moves it with no animation. With `nearest`, the pointer in a gap targets the
 * closest item, and a mouse click that starts and ends in the same gap clicks that item.
 */
export function useFluidHover({ nearest = false }: { nearest?: boolean } = {}): FluidHover {
  const containerRef = React.useRef<HTMLElement | null>(null)
  const items = React.useRef(new Map<number, HTMLElement>())
  const refCallbacks = React.useRef(new Map<number, React.RefCallback<HTMLElement>>())
  const focusHandlers = React.useRef(new Map<number, React.FocusEventHandler>())
  const observer = React.useRef<ResizeObserver | null>(null)
  /** Item boxes in container coordinates, measured on demand and dropped on resize or (un)registration. */
  const boxes = React.useRef<Map<number, Box> | null>(null)
  /** The press that may become a gap click: its pointer type and the gap's nearest item (null: not a gap). */
  const press = React.useRef<{ type: string; gapIndex: number | null } | null>(null)
  const lastPointer = React.useRef<{ x: number; y: number } | null>(null)
  /** The current highlight, readable from event handlers without re-creating them. */
  const latest = React.useRef<HighlightState>(HIDDEN)
  const [highlight, setHighlight] = React.useState<HighlightState>(HIDDEN)

  const commit = React.useCallback((next: HighlightState) => {
    latest.current = next
    setHighlight(next)
  }, [])

  const boxOf = React.useCallback((index: number): Box | undefined => {
    const container = containerRef.current
    if (!container) return undefined
    if (!boxes.current) {
      boxes.current = new Map([...items.current].map(([i, el]) => [i, measure(container, el)]))
    }
    return boxes.current.get(index)
  }, [])

  /** A viewport point in container coordinates (one container measure). */
  const toLocal = React.useCallback((x: number, y: number) => {
    const container = containerRef.current!
    const c = container.getBoundingClientRect()
    return { x: x - c.left - container.clientLeft + container.scrollLeft, y: y - c.top - container.clientTop + container.scrollTop }
  }, [])

  /** The item whose box holds the point; else, with `nearest`, the closest one; else null. */
  const indexAt = React.useCallback(
    (point: { x: number; y: number }): number | null => {
      const entries = [...items.current.keys()].sort((a, b) => a - b).flatMap((i) => {
        const box = boxOf(i)
        return box ? [[i, edges(box)] as const] : []
      })
      const inside = entries.find(([, r]) => point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom)
      if (inside) return inside[0]
      if (!nearest) return null
      const found = nearestIndex(entries.map(([, r]) => r), point)
      return found === -1 ? null : entries[found][0]
    },
    [boxOf, nearest],
  )

  const itemContaining = React.useCallback((target: EventTarget | null): number | null => {
    if (!(target instanceof Node)) return null
    for (const [index, el] of items.current) if (el.contains(target)) return index
    return null
  }, [])

  /** Put the highlight on item `index`. Same item: no re-measure, only the source is updated. */
  const place = React.useCallback(
    (index: number, source: Source) => {
      if (isOff()) return
      const prev = latest.current
      if (prev.state === "visible" && prev.index === index) {
        if (prev.source !== source) commit({ ...prev, source, motion: source === "keyboard" ? "none" : prev.motion })
        return
      }
      const box = boxOf(index)
      if (!box) return
      const motion = source === "keyboard" ? "none" : prev.state === "hidden" ? "fade" : "slide"
      commit({ index, box, state: "visible", motion, source })
    },
    [boxOf, commit],
  )

  /** Hide the highlight, but only if `source` (when given) is what placed it. */
  const hide = React.useCallback(
    (motion: "fade" | "none", source?: Source) => {
      const prev = latest.current
      if (prev.state === "hidden" || (source && prev.source !== source)) return
      commit({ ...prev, index: null, state: "hidden", motion, source: null })
    },
    [commit],
  )

  // Re-measure when the container or an item changes size; never per frame.
  React.useEffect(() => {
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => {
      boxes.current = null
      const prev = latest.current
      if (prev.state === "hidden" || prev.index === null) return
      const box = boxOf(prev.index)
      if (!box) hide("none")
      else if (!sameBox(prev.box, box)) commit({ ...prev, box, motion: "none" })
    })
    observer.current = ro
    if (containerRef.current) ro.observe(containerRef.current)
    for (const el of items.current.values()) ro.observe(el)
    return () => {
      ro.disconnect()
      observer.current = null
    }
  }, [boxOf, commit, hide])

  const containerRefCallback = React.useCallback((el: HTMLElement | null) => {
    if (containerRef.current) observer.current?.unobserve(containerRef.current)
    containerRef.current = el
    boxes.current = null
    if (el) observer.current?.observe(el)
  }, [])

  const registerItem = React.useCallback(
    (index: number) => {
      let ref = refCallbacks.current.get(index)
      if (!ref) {
        ref = (el: HTMLElement | null) => {
          const prev = items.current.get(index)
          if (prev) observer.current?.unobserve(prev)
          boxes.current = null
          if (el) {
            items.current.set(index, el)
            observer.current?.observe(el)
          } else {
            items.current.delete(index)
            // The highlighted item went away: never leave the highlight on its stale box.
            if (latest.current.index === index) hide("none")
          }
        }
        refCallbacks.current.set(index, ref)
      }
      let onFocus = focusHandlers.current.get(index)
      if (!onFocus) {
        onFocus = (e: React.FocusEvent) => {
          // Only keyboard focus (`:focus-visible`) moves the highlight; a mouse click's focus is already under it.
          if (!e.currentTarget.matches(":focus-visible")) return
          boxes.current = null // focus is rare; measure fresh
          place(index, "keyboard")
        }
        focusHandlers.current.set(index, onFocus)
      }
      return { ref, onFocus }
    },
    [hide, place],
  )

  /**
   * Items moved (a scroll, an animation ending): drop the cached boxes and, if the highlight is showing,
   * snap it to the item now under the still mouse (or keep its item, for keyboard) at that item's new box.
   */
  const refresh = React.useCallback(() => {
    boxes.current = null
    const prev = latest.current
    if (prev.state === "hidden" || prev.index === null || !containerRef.current) return
    const p = lastPointer.current
    const index = (prev.source === "pointer" && p ? indexAt(toLocal(p.x, p.y)) : null) ?? prev.index
    const box = boxOf(index)
    if (!box) return hide("none")
    if (index !== prev.index || !sameBox(prev.box, box)) commit({ ...prev, index, box, motion: "none" })
  }, [boxOf, commit, hide, indexAt, toLocal])

  /** The mouse is over `e.target` at this point: put the highlight on that item (or, with `nearest`, the closest). */
  const track = React.useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== "mouse") return
      lastPointer.current = { x: e.clientX, y: e.clientY }
      const index = itemContaining(e.target) ?? (nearest ? indexAt(toLocal(e.clientX, e.clientY)) : null)
      if (index !== null) place(index, "pointer")
    },
    [indexAt, itemContaining, nearest, place, toLocal],
  )

  const containerProps = React.useMemo<FluidHover["containerProps"]>(
    () => ({
      ref: containerRefCallback,
      onPointerEnter: (e) => {
        if (e.pointerType === "mouse") boxes.current = null // a fresh entry measures fresh
      },
      onPointerMove: track,
      // A wheel scroll under a still mouse fires pointerover (not pointermove) on the item that slid under it.
      onPointerOver: track,
      onPointerLeave: (e) => {
        if (e.pointerType !== "mouse") return
        lastPointer.current = null
        hide("fade", "pointer")
      },
      // Capture phase, so scrolling an inner viewport (which does not bubble) counts too.
      onScrollCapture: refresh,
      // Items that finish animating in may have moved; the highlight's own transitions are not news.
      onAnimationEndCapture: (e) => {
        if (!isHighlight(e.target)) refresh()
      },
      onTransitionEndCapture: (e) => {
        if (!isHighlight(e.target)) refresh()
      },
      onPointerDown: (e) => {
        // A gap is spacing only: a press on a control of its own (an input, a heading's link, a scrollbar) is not one.
        const inGap = nearest && itemContaining(e.target) === null && !isInteractiveWithin(e.target, e.currentTarget)
        press.current = { type: e.pointerType, gapIndex: inGap ? indexAt(toLocal(e.clientX, e.clientY)) : null }
      },
      onClick: (e) => {
        // Route a mouse click to the nearest item only when it both started and ended in the same gap.
        // Touch and pen taps stay native; keyboard-generated clicks (`detail` 0) are never gap clicks.
        const started = press.current
        press.current = null
        if (!nearest || isOff() || e.detail === 0 || !started || started.type !== "mouse" || started.gapIndex === null) return
        if (itemContaining(e.target) !== null || isInteractiveWithin(e.target, e.currentTarget)) return
        const index = indexAt(toLocal(e.clientX, e.clientY))
        if (index === started.gapIndex) items.current.get(index)?.click()
      },
      onBlur: (e) => {
        // Keyboard focus leaving the list takes a keyboard-placed highlight with it, with no animation.
        if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return
        hide("none", "keyboard")
      },
    }),
    [containerRefCallback, hide, indexAt, itemContaining, nearest, refresh, toLocal, track],
  )

  const { box, state, motion, index } = highlight
  const highlightProps = React.useMemo<FluidHoverHighlightProps>(
    () => ({
      "data-state": state,
      "data-motion": motion,
      style: { width: box.width, height: box.height, transform: `translate(${box.x}px, ${box.y}px)` },
    }),
    [box, state, motion],
  )

  return { containerProps, registerItem, activeIndex: index, highlightProps }
}

/**
 * The moving highlight. Render it once, first, inside the container. Hidden entirely when `<html>` carries
 * `data-fluid-hover="off"`. Under reduced motion it fades but never slides.
 */
export function FluidHoverHighlight({ className, ...props }: FluidHoverHighlightProps & { className?: string }) {
  return (
    <div
      aria-hidden
      data-slot="fluid-hover-highlight"
      className={cn(
        "pointer-events-none absolute top-0 left-0 -z-10 rounded-md bg-accent opacity-0 data-[state=visible]:opacity-100",
        // Appear and leave: opacity only, so a fresh entry fades in place instead of sliding from the last spot.
        "data-[motion=fade]:transition-opacity data-[motion=fade]:duration-(--spring-fast-duration) data-[motion=fade]:ease-(--spring-fast-ease)",
        "data-[motion=fade]:data-[state=hidden]:duration-(--spring-fast-exit-duration) data-[motion=fade]:data-[state=hidden]:ease-(--ease-out)",
        // Move between items: transform plus the measured size (the recorded exception), on the fast spring.
        // No named utility transitions width and height, so this one list of properties is spelled out.
        // eslint-disable-next-line better-tailwindcss/no-restricted-classes -- measured width/height may animate here (recorded exception, rules/motion.md)
        "data-[motion=slide]:transition-[transform,width,height,opacity] data-[motion=slide]:duration-(--spring-fast-duration) data-[motion=slide]:ease-(--spring-fast-ease)",
        "motion-reduce:data-[motion=slide]:transition-opacity",
        // Keyboard: snap.
        "data-[motion=none]:transition-none data-[motion=none]:duration-0",
        "[html[data-fluid-hover=off]_&]:hidden",
        className,
      )}
      {...props}
    />
  )
}
