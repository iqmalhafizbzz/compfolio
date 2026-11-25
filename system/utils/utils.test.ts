import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("merges conflicting font-size tokens, last wins", () => {
    expect(cn("text-(length:--fs-body)", "text-(length:--fs-caption)")).toBe("text-(length:--fs-caption)");
  });
  it("merges conflicting line-height tokens", () => {
    expect(cn("leading-(--lh-body)", "leading-(--lh-caption)")).toBe("leading-(--lh-caption)");
  });
  it("keeps font-size and colour utilities together", () => {
    expect(cn("text-(length:--fs-body)", "text-primary")).toBe("text-(length:--fs-body) text-primary");
  });
  it("treats unlabelled --fs-* variables as font size, not colour", () => {
    expect(cn("text-primary", "text-(--fs-body)")).toBe("text-primary text-(--fs-body)");
    expect(cn("text-(--fs-body)", "text-(--fs-caption)")).toBe("text-(--fs-caption)");
  });
});
