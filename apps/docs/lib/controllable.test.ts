import { describe, expect, it } from "vitest";
import { playgroundCode } from "./controllable";

describe("playgroundCode", () => {
  it("renders only props that differ from their defaults", () => {
    expect(playgroundCode("Button", { variant: "outline", size: "default" }, { variant: "default", size: "default" })).toBe(
      '<Button variant="outline" />',
    );
  });
  it("renders every changed prop in order", () => {
    expect(playgroundCode("Button", { variant: "outline", size: "sm" }, { variant: "default", size: "default" })).toBe(
      '<Button variant="outline" size="sm" />',
    );
  });
  it("renders true booleans bare and omits false ones", () => {
    expect(playgroundCode("Switch", { disabled: true, checked: false }, { disabled: false, checked: false })).toBe("<Switch disabled />");
  });
  it("renders a boolean turned off from a true default as ={false}", () => {
    expect(playgroundCode("Switch", { checked: false }, { checked: true })).toBe("<Switch checked={false} />");
  });
  it("omits empty and undefined values and escapes quotes", () => {
    expect(playgroundCode("Input", { placeholder: "", id: undefined }, {})).toBe("<Input />");
    expect(playgroundCode("Input", { placeholder: 'a"b' }, {})).toBe('<Input placeholder="a&quot;b" />');
  });
});
