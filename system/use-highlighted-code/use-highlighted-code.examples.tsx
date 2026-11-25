"use client"

import { useHighlightedCode } from "@/hooks/use-highlighted-code"

export function Default() {
  return <code>{useHighlightedCode.name}</code>
}
