export function ControlHeights() {
  return (
    <div className="flex items-end gap-6">
      {(["default", "compact"] as const).map((size) => (
        <div key={size} data-size={size} className="flex flex-col items-start gap-2">
          <code className="text-xs text-muted-foreground">{size}</code>
          <div className="flex items-center rounded border bg-muted px-(--px)" style={{ height: "var(--control)" }}>
            {size} control
          </div>
        </div>
      ))}
    </div>
  )
}
