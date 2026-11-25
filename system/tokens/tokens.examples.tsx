import { colors, brand, brandColors } from "@/lib/token-values"

const names = [...Object.keys(colors), ...Object.keys(brandColors(brand))].filter((n) => n !== "overlay")

export function Swatches() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {names.map((name) => (
        <div key={name} className="flex flex-col gap-1.5">
          <div className="h-12 rounded-md border" style={{ background: `var(--${name})` }} />
          <code className="text-xs text-muted-foreground">{name}</code>
        </div>
      ))}
    </div>
  )
}

export function SurfaceLadder() {
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-surface-1 p-3">
      <div className="bg-surface-1 rounded-md p-2 text-xs">bg-surface-1</div>
      <div className="bg-surface-2 rounded-md p-2 text-xs">bg-surface-2</div>
      <div className="bg-surface-3 rounded-md p-2 text-xs">bg-surface-3</div>
      <div className="bg-surface-4 rounded-md p-2 text-xs">bg-surface-4</div>
      <div className="bg-surface-5 rounded-md p-2 text-xs">bg-surface-5</div>
      <div className="bg-surface-6 rounded-md p-2 text-xs">bg-surface-6</div>
      <div className="bg-surface-7 rounded-md p-2 text-xs">bg-surface-7</div>
      <div className="bg-surface-8 rounded-md p-2 text-xs">bg-surface-8</div>
    </div>
  )
}
