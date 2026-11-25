"use client"

import * as React from "react"

export const MAX_SURFACE = 8

const SurfaceContext = React.createContext(1)

/** Tells everything below which surface level it sits on. */
export function SurfaceProvider({ value, children }: { value: number; children?: React.ReactNode }) {
  return <SurfaceContext.Provider value={value}>{children}</SurfaceContext.Provider>
}

/** The level of the surface the caller sits on; 1 on the bare page. */
export function useSurface(): number {
  return React.useContext(SurfaceContext)
}
