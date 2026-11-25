import { cn } from "@/lib/utils";

export type PreviewWidth = "full" | "tablet" | "mobile";
export type PreviewThemes = "current" | "both";

const WIDTHS: Record<PreviewWidth, string | undefined> = { full: undefined, tablet: "768px", mobile: "375px" };

export function PreviewFrame({
  width,
  themes,
  children,
}: {
  width: PreviewWidth;
  themes: PreviewThemes;
  children: React.ReactNode;
}) {
  const box = (theme?: "light" | "dark") => (
    <div
      key={theme ?? "current"}
      data-preview={theme ?? "current"}
      className={cn("bg-background text-foreground max-w-full min-w-0 rounded-lg border p-4", theme)}
      style={{ width: WIDTHS[width] }}
    >
      {children}
    </div>
  );
  return (
    <div className={cn("flex flex-col gap-4", themes === "both" && "md:flex-row")}>
      {themes === "both" ? [box("light"), box("dark")] : box()}
    </div>
  );
}
