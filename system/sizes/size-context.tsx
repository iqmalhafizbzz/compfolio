"use client"

import * as React from "react"
import { typeClasses, type TypeScaleRole } from "@/lib/type-scale"

export type SizeVariant = "default" | "compact"

type SizeValues = { control: number; px: number; itemPx: number; gap: number; icon: number }

/** Mirrors sizes.css; the numbers are for JS-side layout math, the CSS variables style the DOM. */
const sizeValues: Record<SizeVariant, SizeValues> = {
  default: { control: 36, px: 12, itemPx: 8, gap: 8, icon: 16 },
  compact: { control: 28, px: 10, itemPx: 6, gap: 4, icon: 14 },
}

export type SizeContextValue = { size: SizeVariant; setSize: (size: SizeVariant) => void }

const SizeContext = React.createContext<SizeContextValue>({ size: "default", setSize: () => {} })

/** Resolution order: explicit prop, then the surrounding provider, then "default". */
export function resolveSize(prop?: SizeVariant, context?: SizeVariant): SizeVariant {
  return prop ?? context ?? "default"
}

export function SizeProvider({
  size,
  defaultSize,
  children,
}: {
  size?: SizeVariant
  defaultSize?: SizeVariant
  children?: React.ReactNode
}) {
  const parent = useSizeContext().size
  // Undefined until defaultSize or setSize gives this provider a size of its own;
  // until then it follows the parent's current value rather than copying it.
  const [internal, setInternal] = React.useState<SizeVariant | undefined>(defaultSize)
  const resolved = size ?? internal ?? parent
  const setSize = React.useCallback(
    (next: SizeVariant) => {
      if (size === undefined) setInternal(next)
    },
    [size],
  )
  const value = React.useMemo(() => ({ size: resolved, setSize }), [resolved, setSize])
  return (
    <SizeContext.Provider value={value}>
      <div data-size={resolved} style={{ display: "contents" }}>
        {children}
      </div>
    </SizeContext.Provider>
  )
}

export function useSizeContext(): SizeContextValue {
  return React.useContext(SizeContext)
}

export function useSize(): SizeValues & { variant: SizeVariant; type: Record<TypeScaleRole, string> } {
  const { size } = useSizeContext()
  return { variant: size, ...sizeValues[size], type: typeClasses }
}

/**
 * Spread onto portalled popups, which render outside the provider's wrapper div. Only `compact` is
 * forwarded: a popup portals to the page, where the default size already applies, so in the default
 * size the popup stays unmarked and its markup is unchanged.
 */
export function useSizeAttr(): { "data-size"?: "compact" } {
  return useSizeContext().size === "compact" ? { "data-size": "compact" } : {}
}
