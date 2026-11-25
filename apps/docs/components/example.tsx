import { cn } from "@/lib/utils";

export function ExampleWrapper({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="example-wrapper"
      className={cn("bg-background mx-auto grid w-full max-w-5xl gap-12 p-6 md:p-12", className)}
      {...props}
    />
  );
}

export function Example({
  title,
  children,
  className,
  containerClassName,
  ...props
}: React.ComponentProps<"div"> & {
  title?: string;
  containerClassName?: string;
}) {
  return (
    <div
      data-slot="example"
      className={cn("mx-auto grid w-full max-w-lg min-w-0 content-start items-start gap-8", containerClassName)}
    >
      {title && <div className="text-muted-foreground px-1.5 py-2 text-xs font-medium">{title}</div>}
      <div
        data-slot="example-component"
        className={cn(
          "bg-background text-foreground flex min-w-0 flex-col items-center justify-center gap-6 border border-dashed p-4",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </div>
  );
}
