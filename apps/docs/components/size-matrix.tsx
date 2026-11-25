import { SizeProvider } from "@/lib/size-context";

export function SizeMatrix({ children }: { children: React.ReactNode }) {
  return (
    <section id="size-matrix" className="flex flex-col gap-2">
      <h2 className="text-lg font-medium">Sizes</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {(["default", "compact"] as const).map((size) => (
          <div key={size} className="flex flex-col gap-2">
            <span className="text-muted-foreground text-xs">{size}</span>
            <SizeProvider size={size}>
              <div className="rounded-lg border p-4">{children}</div>
            </SizeProvider>
          </div>
        ))}
      </div>
    </section>
  );
}
