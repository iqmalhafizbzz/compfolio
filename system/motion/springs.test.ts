import { describe, expect, it } from "vitest";
import { exitFallbackMs, spring } from "./springs";

describe("spring tiers", () => {
  it("defines three bounce-free tiers", () => {
    expect(spring.fast).toEqual({ type: "spring", duration: 0.08, bounce: 0, exit: { duration: 0.06 } });
    expect(spring.moderate).toEqual({ type: "spring", duration: 0.16, bounce: 0, exit: { duration: 0.12 } });
    expect(spring.slow.bounce).toBe(0);
    expect(spring.slow.duration).toBe(0.24);
  });
  it("derives the exit fallback timer as exit duration plus 100ms", () => {
    expect(exitFallbackMs(spring.slow)).toBe(260);
    expect(exitFallbackMs(spring.fast)).toBe(160);
  });
});
