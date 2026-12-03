import { describe, expect, it } from "vitest";
import { searchPieces, type SearchEntry } from "./search";

const entry = (name: string, title: string, keywords: string[], description = `${title} from shadcn/ui (Base UI).`): SearchEntry => ({
  name,
  title,
  layer: "ui",
  description,
  keywords,
});

const entries: SearchEntry[] = [
  entry("switch", "Switch", ["toggle", "on/off"]),
  entry("tabs", "Tabs", ["segmented", "view switcher", "tab bar"]),
  entry("toggle", "Toggle", ["toggle button", "pressed"]),
  entry("toggle-group", "Toggle Group", ["segmented control", "view switcher"]),
  entry("badge", "Badge", ["pill", "tag", "chip", "label"]),
  entry("label", "Label", ["form label"]),
  entry("sonner", "Sonner", ["toast", "notification"]),
  entry("toast", "Toast", ["notification", "snackbar"]),
  entry("dialog", "Dialog", ["modal", "popup"]),
  entry("alert-dialog", "Alert Dialog", ["confirm", "modal"]),
  entry("dropdown-menu", "Dropdown Menu", ["dropdown", "actions menu"]),
  entry("input-otp", "Input OTP", ["one-time code", "pin"]),
  entry("chart", "Chart", ["graph", "plot"]),
  entry("message", "Message", ["chat", "conversation"]),
  { name: "sizes", title: "Sizes", layer: "system", description: "Two sizes, default and compact, switched by data-size.", keywords: ["density"] },
];

const names = (hits: { name: string }[]) => hits.map((h) => h.name);

describe("searchPieces", () => {
  it('"switch": Switch first under Matches; Tabs and Toggle Group under Related', () => {
    const r = searchPieces("switch", entries);
    expect(names(r.matches)).toEqual(["switch"]);
    expect(names(r.related)).toEqual(expect.arrayContaining(["tabs", "toggle-group"]));
    expect(r.related.find((h) => h.name === "tabs")?.why).toBe("keyword: view switcher");
  });

  it("keyword hits rank above description hits", () => {
    const withDesc: SearchEntry[] = [...entries.filter((e) => e.name !== "sizes"), { name: "sizes", title: "Sizes", layer: "system", description: "Density you switch by data-size.", keywords: ["density"] }];
    const related = names(searchPieces("switch", withDesc).related);
    expect(related).toContain("sizes");
    expect(related.indexOf("sizes")).toBeGreaterThan(related.indexOf("tabs"));
  });

  it("description matches are whole words: \"switch\" does not list Sizes via \"switched\"", () => {
    expect(names(searchPieces("switch", entries).related)).not.toContain("sizes");
    expect(searchPieces("switched", entries).related.find((h) => h.name === "sizes")?.why).toBe("description: switched");
  });

  it("equal-score hits list the shorter name first: \"tab\" gives Tabs before Table", () => {
    const withTable = [...entries, entry("table", "Table", ["grid"])];
    expect(names(searchPieces("tab", withTable).matches)).toEqual(["tabs", "table"]);
  });

  it('"pill" finds Badge by keyword', () => {
    const r = searchPieces("pill", entries);
    expect(r.matches).toEqual([]);
    expect(r.related[0]).toMatchObject({ name: "badge", title: "Badge", layer: "ui", why: "keyword: pill" });
  });

  it('"toast": Toast is the exact match, Sonner is related', () => {
    const r = searchPieces("toast", entries);
    expect(names(r.matches)).toEqual(["toast"]);
    expect(names(r.related)).toEqual(["sonner"]);
  });

  it('"modal" finds Dialog (and Alert Dialog) by keyword', () => {
    expect(names(searchPieces("modal", entries).related)).toEqual(["dialog", "alert-dialog"]);
  });

  it('a typo, "dailog", still finds Dialog first', () => {
    const r = searchPieces("dailog", entries);
    expect(r.matches).toEqual([]);
    expect(r.related[0]).toMatchObject({ name: "dialog", why: "close to: dialog" });
  });

  it("exact name beats name prefix; both are Matches", () => {
    const r = searchPieces("toggle", entries);
    expect(names(r.matches)).toEqual(["toggle", "toggle-group"]);
    expect(names(r.related)).toEqual(["switch"]);
    expect(r.matches[0].why).toBe("exact name");
  });

  it("matches titles and names regardless of case, spaces or hyphens", () => {
    expect(names(searchPieces("Toggle Group", entries).matches)[0]).toBe("toggle-group");
    expect(names(searchPieces("toggle-group", entries).matches)[0]).toBe("toggle-group");
    expect(names(searchPieces("input otp", entries).matches)).toEqual(["input-otp"]);
    expect(names(searchPieces("  DIALOG ", entries).matches)[0]).toBe("dialog");
  });

  it("a word inside a name is a Match, after prefixes", () => {
    const r = searchPieces("menu", entries);
    expect(names(r.matches)).toEqual(["dropdown-menu"]);
  });

  it("an exact keyword beats a keyword prefix", () => {
    const r = searchPieces("segmented", entries);
    expect(names(r.related)).toEqual(["tabs", "toggle-group"]);
    expect(r.related.map((h) => h.why)).toEqual(["keyword: segmented", "keyword: segmented control"]);
  });

  it("multi-word keywords match whole, hyphens or not", () => {
    expect(searchPieces("one time code", entries).related[0]).toMatchObject({ name: "input-otp", why: "keyword: one-time code" });
    expect(names(searchPieces("view switcher", entries).related)).toEqual(["tabs", "toggle-group"]);
  });

  it("each piece appears once, under its best reason", () => {
    const r = searchPieces("label", entries);
    expect(names(r.matches)).toEqual(["label"]);
    expect(names(r.related)).toEqual(["badge"]);
  });

  it("words common to most descriptions do not match", () => {
    const r = searchPieces("shadcn", entries);
    expect([...r.matches, ...r.related]).toEqual([]);
  });

  it("no match, or an empty query, is empty", () => {
    expect(searchPieces("zzqx", entries)).toEqual({ matches: [], related: [] });
    expect(searchPieces("   ", entries)).toEqual({ matches: [], related: [] });
  });

  it("typo matching is a fallback: a real hit hides near-misses", () => {
    expect(names(searchPieces("chat", entries).related)).toEqual(["message"]);
    expect(names(searchPieces("grahp", entries).related)).toEqual(["chart"]);
  });

  it("a word inside a name must start with the query (no mid-word matches)", () => {
    expect(searchPieces("own", entries)).toEqual({ matches: [], related: [] });
  });

  it("short queries do not fuzzy-match", () => {
    expect(searchPieces("tbs", entries)).toEqual({ matches: [], related: [] });
  });
});
