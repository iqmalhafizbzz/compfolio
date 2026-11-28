"use client"

import * as React from "react"
import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area"

const items = Array.from({ length: 30 }, (_, i) => `Item ${i + 1}`)

// A system piece cannot import ui, so this mirrors the stock Scroll Area's slots with Base UI directly.
function Area({ className, fade }: { className?: string; fade?: boolean }) {
  return (
    <ScrollAreaPrimitive.Root data-slot="scroll-area" className={`relative h-40 w-56 rounded-lg border ${className ?? ""}`}>
      <ScrollAreaPrimitive.Viewport data-slot="scroll-area-viewport" className={`size-full rounded-[inherit] outline-none ${fade ? "scroll-fade" : ""}`}>
        <ul className="p-3 text-sm">
          {items.map((item) => (
            <li key={item} className="py-1">{item}</li>
          ))}
        </ul>
      </ScrollAreaPrimitive.Viewport>
      <ScrollAreaPrimitive.Scrollbar data-slot="scroll-area-scrollbar" orientation="vertical" className="flex h-full w-2.5 touch-none p-px select-none transition-colors">
        <ScrollAreaPrimitive.Thumb data-slot="scroll-area-thumb" className="relative flex-1 rounded-full bg-border" />
      </ScrollAreaPrimitive.Scrollbar>
    </ScrollAreaPrimitive.Root>
  )
}

export function Scrollbar() {
  return (
    <div data-scroll-example>
      <Area />
    </div>
  )
}

export function ScrollAreaFade() {
  return (
    <div data-scroll-example>
      <Area fade />
    </div>
  )
}

export function FadeVertical() {
  return (
    <ul data-fade className="scroll-fade h-40 w-56 overflow-auto rounded-lg border p-3 text-sm">
      {items.map((item) => (
        <li key={item} className="py-1">{item}</li>
      ))}
    </ul>
  )
}

export function FadeHorizontal() {
  return (
    <ul data-fade className="scroll-fade flex w-56 gap-2 overflow-auto rounded-lg border p-3 text-sm">
      {items.map((item) => (
        <li key={item} className="shrink-0 rounded-md border px-3 py-1">{item}</li>
      ))}
    </ul>
  )
}
