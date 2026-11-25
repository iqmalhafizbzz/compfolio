"use client"

import { DirectionProvider, useDirection } from "@/components/ui/direction"

function CurrentDirection() {
  const direction = useDirection()
  return <p>Direction: {direction}</p>
}

export function Default() {
  return (
    <div className="flex flex-col gap-4">
      <DirectionProvider direction="ltr">
        <CurrentDirection />
      </DirectionProvider>
      <DirectionProvider direction="rtl">
        <div dir="rtl">
          <CurrentDirection />
        </div>
      </DirectionProvider>
    </div>
  )
}
