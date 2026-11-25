import { SizeProvider } from "@/lib/size-context"

export function ControlHeights() {
  return (
    <div className="flex items-end gap-6">
      {(["default", "compact"] as const).map((size) => (
        <SizeProvider key={size} size={size}>
          <div data-region={size} className="flex flex-col items-start gap-2">
            <code className="text-xs text-muted-foreground">{size}</code>
            <div
              className="flex items-center rounded border bg-muted px-(--px)"
              style={{ height: "var(--control)", fontSize: "var(--fs-body)" }}
            >
              {size} control
            </div>
          </div>
        </SizeProvider>
      ))}
    </div>
  )
}
