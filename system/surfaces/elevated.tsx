"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { MAX_SURFACE, SurfaceProvider, useSurface } from "@/lib/surface-context"
import { surfaceClasses } from "@/lib/surface-classes"

type ElevatedProps = React.ComponentProps<"div"> & {
  /** Levels above whatever this sits on: +2 for menus, +4 for dialogs. */
  offset: number
  /** Shadow level when it should differ from the background level. */
  shadowLevel?: number
}

export function Elevated({ offset, shadowLevel, className, style, children, ref, ...props }: ElevatedProps) {
  const level = Math.min(useSurface() + offset, MAX_SURFACE)
  return (
    <div
      ref={ref}
      className={cn(surfaceClasses(level, shadowLevel ?? level), className)}
      // Transparent outline keeps an edge in forced-colours mode.
      style={{ outline: "1px solid transparent", ...style }}
      {...props}
    >
      <SurfaceProvider value={level}>{children}</SurfaceProvider>
    </div>
  )
}
