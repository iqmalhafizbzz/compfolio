"use client"

import { useIsMobile } from "@/hooks/use-mobile"

export function Default() {
  const value = useIsMobile()
  return <p>{String(value)}</p>
}
