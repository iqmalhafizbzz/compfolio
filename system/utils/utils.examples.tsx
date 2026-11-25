import { cn } from "@/lib/utils"

export function MergeClasses() {
  const active = true
  return (
    <code>
      {cn("px-2 py-1", active && "bg-primary", "px-4")}
    </code>
  )
}
