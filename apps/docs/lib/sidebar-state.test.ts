import { describe, expect, it } from "vitest";
import { readOpenSections } from "./sidebar-state";

const ALL_OPEN = { "getting-started": true, system: true, ui: true, composite: true };

describe("readOpenSections", () => {
  it("opens every section when nothing is saved", () => {
    expect(readOpenSections(null)).toEqual(ALL_OPEN);
  });
  it("opens every section when the saved data is not valid JSON", () => {
    expect(readOpenSections("{nope")).toEqual(ALL_OPEN);
  });
  it("opens every section when the saved data is not an object", () => {
    expect(readOpenSections("[1]")).toEqual(ALL_OPEN);
    expect(readOpenSections("null")).toEqual(ALL_OPEN);
  });
  it("closes only the sections saved as false", () => {
    expect(readOpenSections('{"system":false}')).toEqual({ ...ALL_OPEN, system: false });
  });
  it("ignores non-boolean values", () => {
    expect(readOpenSections('{"system":"no","ui":0}')).toEqual(ALL_OPEN);
  });
});
