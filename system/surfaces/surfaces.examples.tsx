"use client"

import { Elevated } from "@/lib/elevated"
import { useSurface } from "@/lib/surface-context"

function Label({ name }: { name: string }) {
  return (
    <p className="text-xs text-muted-foreground">
      {name}: level {useSurface()}
    </p>
  )
}

export function Nesting() {
  return (
    <div className="rounded-lg bg-surface-1 p-6">
      <Label name="page" />
      <Elevated offset={2} className="mt-3 rounded-lg p-4">
        <Label name="Elevated 2" />
        <Elevated offset={2} className="mt-3 rounded-lg p-4">
          <Label name="Elevated 2 + 2" />
        </Elevated>
      </Elevated>
    </div>
  )
}

export function MenuInDialog() {
  return (
    <div className="rounded-lg bg-surface-1 p-6">
      <Elevated offset={4} className="rounded-xl p-4">
        <Label name="dialog (+4)" />
        <Elevated offset={2} className="mt-3 rounded-lg p-3">
          <Label name="menu (+2)" />
        </Elevated>
      </Elevated>
    </div>
  )
}
