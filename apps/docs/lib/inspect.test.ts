import { describe, expect, it } from "vitest";
import { describeElement } from "./inspect";

const map = { "cn-button": "h-(--control) px-(--px)", "cn-button-variant-default": "bg-primary" };

describe("describeElement", () => {
  it("lists each cn-* hook with its classes and ignores other classes", () => {
    expect(describeElement("cn-button cn-button-variant-default foo", "button", map)).toEqual({
      slot: "button",
      hooks: [
        { hook: "cn-button", classes: ["h-(--control)", "px-(--px)"] },
        { hook: "cn-button-variant-default", classes: ["bg-primary"] },
      ],
    });
  });
  it("keeps a hook with no mapping, with no classes", () => {
    expect(describeElement("cn-unknown", null, map)).toEqual({ slot: null, hooks: [{ hook: "cn-unknown", classes: [] }] });
  });
});
