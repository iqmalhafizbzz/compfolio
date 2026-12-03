import { describe, expect, it } from "vitest";
import { buildNav, type NavInput } from "./nav-groups";

const item = (name: string, layer: NavInput["layer"], categories?: string[]): NavInput => ({
  name,
  title: name.toUpperCase(),
  status: "stock",
  layer,
  ...(categories ? { categories } : {}),
});

describe("buildNav", () => {
  it("orders System, UI, user sections in file order, then Composites; empty groups are hidden", () => {
    const nav = buildNav(
      [
        item("zeta", "composite"),
        item("signup", "composite", ["forms"]),
        item("button", "ui"),
        item("shell", "composite", ["app-shell"]),
        item("utils", "system"),
        item("login", "composite", ["forms"]),
      ],
      [
        { id: "forms", label: "Forms" },
        { id: "empty", label: "Nothing here" },
        { id: "app-shell", label: "App shell" },
      ],
    );
    expect(nav.map((g) => [g.id, g.layer, g.label, g.items.map((i) => i.name)])).toEqual([
      ["system", "system", "System", ["utils"]],
      ["ui", "ui", "UI", ["button"]],
      ["forms", "composite", "Forms", ["login", "signup"]],
      ["app-shell", "composite", "App shell", ["shell"]],
      ["composite", "composite", "Composites", ["zeta"]],
    ]);
  });

  it("puts a composite whose category is unknown under Composites", () => {
    const nav = buildNav([item("x", "composite", ["gone"])], []);
    expect(nav.map((g) => g.id)).toEqual(["composite"]);
  });

  it("ignores categories on library pieces", () => {
    const nav = buildNav([item("button", "ui", ["forms"])], [{ id: "forms", label: "Forms" }]);
    expect(nav.map((g) => g.id)).toEqual(["ui"]);
  });

  it("keeps only name, title and status on items", () => {
    expect(buildNav([item("signup", "composite", ["forms"])], [{ id: "forms", label: "Forms" }])[0].items).toEqual([
      { name: "signup", title: "SIGNUP", status: "stock" },
    ]);
  });
});
