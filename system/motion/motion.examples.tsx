"use client"

import { motion } from "motion/react"
import { useState } from "react"
import { spring } from "@/lib/springs"

export function Tiers() {
  const [on, setOn] = useState(false)
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        className="w-fit rounded-md border px-3 py-1 text-sm"
        onClick={() => setOn((v) => !v)}
      >
        Toggle
      </button>
      {(["fast", "moderate", "slow"] as const).map((name) => (
        <div key={name} className="flex items-center gap-3">
          <code className="w-20 text-xs text-muted-foreground">{name}</code>
          <div className="relative h-8 flex-1 rounded-md bg-surface-2">
            <motion.div
              className="absolute top-1 left-1 size-6 rounded-sm bg-primary"
              animate={{ x: on ? 192 : 0 }}
              transition={spring[name]}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
