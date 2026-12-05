"use client"

import * as React from "react"
import { clampLevel } from "@/lib/surface-classes"

const SurfaceContext = React.createContext(1)

type SurfaceProviderProps = { children?: React.ReactNode } & (
  | { /** The level everything below sits on. */ value: number; offset?: never }
  | { /** Levels above the current one, like `Elevated` but with no element: for popups whose own looks stay stock. */ offset: number; value?: never }
)

/** Tells everything below which surface level it sits on, either as a fixed `value` or as an `offset` from the current level (capped at 8). */
export function SurfaceProvider({ value, offset, children }: SurfaceProviderProps) {
  const current = useSurface()
  const level = value ?? clampLevel(current + (offset ?? 0))
  return <SurfaceContext.Provider value={level}>{children}</SurfaceContext.Provider>
}

/** The level of the surface the caller sits on; 1 on the bare page. */
export function useSurface(): number {
  return React.useContext(SurfaceContext)
}
