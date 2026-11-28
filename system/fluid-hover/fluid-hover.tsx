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
type HighlightState = {
  index: number | null
  box: Box
  state: FluidHoverHighlightProps["data-state"]
  motion: FluidHoverHighlightProps["data-motion"]
}

const HIDDEN: HighlightState = { index: null, box: { x: 0, y: 0, width: 0, height: 0 }, state: "hidden", motion: "fade" }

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

const sameBox = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height

/**
 * One highlight that follows the mouse across a list's items. Mouse only: touch and pen keep their native
 * behaviour. Keyboard focus moves it with no animation. With `nearest`, the pointer in a gap targets the
 * closest item, and a mouse click in a gap clicks that item.
 */
export function useFluidHover({ nearest = false }: { nearest?: boolean } = {}): FluidHover {
  const containerRef = React.useRef<HTMLElement | null>(null)
  const items = React.useRef(new Map<number, HTMLElement>())
  const refCallbacks = React.useRef(new Map<number, React.RefCallback<HTMLElement>>())
  const focusHandlers = React.useRef(new Map<number, React.FocusEventHandler>())
  const observer = React.useRef<ResizeObserver | null>(null)
  const lastPointerType = React.useRef("")
  const [highlight, setHighlight] = React.useState<HighlightState>(HIDDEN)

  /** Show the highlight at item `index`, measured now. */
  const showAt = React.useCallback((index: number, how: "pointer" | "keyboard") => {
    const container = containerRef.current
    const item = items.current.get(index)
    if (!container || !item) return
    const box = measure(container, item)
    setHighlight((prev) => {
      const motion = how === "keyboard" ? "none" : prev.state === "hidden" ? "fade" : prev.index === index && prev.motion !== "none" ? prev.motion : "slide"
      if (prev.state === "visible" && prev.index === index && prev.motion === motion && sameBox(prev.box, box)) return prev
      return { index, box, state: "visible", motion }
    })
  }, [])

  const hide = React.useCallback((motion: "fade" | "none") => {
    setHighlight((prev) => (prev.state === "hidden" && prev.motion === motion ? prev : { ...prev, index: null, state: "hidden", motion }))
  }, [])

  /** Registered items in index order, for gap lookups. */
  const sortedItems = React.useCallback(() => [...items.current.entries()].sort(([a], [b]) => a - b), [])

  /** The registered item the event is over, else (with `nearest`) the closest one, else null. */
  const targetIndex = React.useCallback(
    (target: EventTarget | null, point: { x: number; y: number }): number | null => {
      for (const [index, el] of items.current) if (target instanceof Node && el.contains(target)) return index
      if (!nearest) return null
      const entries = sortedItems()
      const found = nearestIndex(entries.map(([, el]) => el.getBoundingClientRect()), point)
      return found === -1 ? null : entries[found][0]
    },
    [nearest, sortedItems],
  )

  // Re-measure when the container or an item changes size; never per frame.
  React.useEffect(() => {
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => {
      setHighlight((prev) => {
        const container = containerRef.current
        const item = prev.index === null ? undefined : items.current.get(prev.index)
        if (prev.state === "hidden" || !container || !item) return prev
        const box = measure(container, item)
        return sameBox(prev.box, box) ? prev : { ...prev, box, motion: "none" }
      })
    })
    observer.current = ro
    if (containerRef.current) ro.observe(containerRef.current)
    for (const el of items.current.values()) ro.observe(el)
    return () => {
      ro.disconnect()
      observer.current = null
    }
  }, [])

  const containerRefCallback = React.useCallback((el: HTMLElement | null) => {
    if (containerRef.current) observer.current?.unobserve(containerRef.current)
    containerRef.current = el
    if (el) observer.current?.observe(el)
  }, [])

  const registerItem = React.useCallback(
    (index: number) => {
      let ref = refCallbacks.current.get(index)
      if (!ref) {
        ref = (el: HTMLElement | null) => {
          const prev = items.current.get(index)
          if (prev) observer.current?.unobserve(prev)
          if (el) {
            items.current.set(index, el)
            observer.current?.observe(el)
          } else items.current.delete(index)
        }
        refCallbacks.current.set(index, ref)
      }
      let onFocus = focusHandlers.current.get(index)
      if (!onFocus) {
        onFocus = (e: React.FocusEvent) => {
          // Only keyboard focus (`:focus-visible`) moves the highlight; a mouse click's focus is already under it.
          if (e.currentTarget.matches(":focus-visible")) showAt(index, "keyboard")
        }
        focusHandlers.current.set(index, onFocus)
      }
      return { ref, onFocus }
    },
    [showAt],
  )

  const containerProps = React.useMemo<FluidHover["containerProps"]>(
    () => ({
      ref: containerRefCallback,
      onPointerMove: (e) => {
        if (e.pointerType !== "mouse") return
        const index = targetIndex(e.target, { x: e.clientX, y: e.clientY })
        if (index !== null) showAt(index, "pointer")
      },
      onPointerLeave: (e) => {
        if (e.pointerType === "mouse") hide("fade")
      },
      onPointerDown: (e) => {
        lastPointerType.current = e.pointerType
      },
      onClick: (e) => {
        // Route a mouse click in a gap to the nearest item; touch and pen taps stay native.
        if (!nearest || lastPointerType.current !== "mouse") return
        for (const el of items.current.values()) if (e.target instanceof Node && el.contains(e.target)) return
        const index = targetIndex(null, { x: e.clientX, y: e.clientY })
        if (index !== null) items.current.get(index)?.click()
      },
      onBlur: (e) => {
        // Keyboard focus leaving the list takes the highlight with it, with no animation.
        if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return
        setHighlight((prev) => (prev.motion === "none" && prev.state === "visible" ? { ...prev, index: null, state: "hidden" } : prev))
      },
    }),
    [containerRefCallback, hide, nearest, showAt, targetIndex],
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
