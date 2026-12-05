// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { typeClasses } from "../typography/type-scale";
import { resolveSize, SizeProvider, useSize, useSizeAttr, useSizeContext } from "./size-context";

afterEach(cleanup);

function Probe() {
  const { variant, control, px, itemPx, gap, icon, type } = useSize();
  const attr = useSizeAttr();
  return (
    <output data-testid="probe" data-attr={attr["data-size"]}>
      {JSON.stringify({ variant, control, px, itemPx, gap, icon, body: type.body })}
    </output>
  );
}

const read = () => {
  const el = screen.getByTestId("probe");
  return { attr: el.dataset.attr, ...JSON.parse(el.textContent ?? "{}") };
};

describe("SizeProvider", () => {
  it("gives children compact values and renders a display: contents data-size wrapper", () => {
    const { container } = render(
      <SizeProvider size="compact">
        <Probe />
      </SizeProvider>,
    );
    expect(read()).toMatchObject({ variant: "compact", control: 28, px: 10, itemPx: 6, gap: 4, icon: 14, attr: "compact" });
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.getAttribute("data-size")).toBe("compact");
    expect(wrapper.style.display).toBe("contents");
  });

  it("gives default values outside any provider", () => {
    render(<Probe />);
    expect(read()).toMatchObject({ variant: "default", control: 36, px: 12, itemPx: 8, gap: 8, icon: 16 });
    // Popups spread useSizeAttr(); in the default size they stay unmarked, so stock markup is unchanged.
    expect(read().attr).toBeUndefined();
  });

  it("exposes literal type classes from the type scale", () => {
    render(
      <SizeProvider size="compact">
        <Probe />
      </SizeProvider>,
    );
    expect(read().body).toBe(typeClasses.body);
  });

  it("lets a nested provider override its parent", () => {
    render(
      <SizeProvider size="compact">
        <SizeProvider size="default">
          <Probe />
        </SizeProvider>
      </SizeProvider>,
    );
    expect(read().control).toBe(36);
  });

  it("inherits the parent size when a nested provider has no size or defaultSize", () => {
    render(
      <SizeProvider size="compact">
        <SizeProvider>
          <Probe />
        </SizeProvider>
      </SizeProvider>,
    );
    expect(read().control).toBe(28);
  });

  it("follows a changing parent until it has a size of its own", () => {
    const tree = (parent: "default" | "compact") => (
      <SizeProvider size={parent}>
        <SizeProvider>
          <Probe />
        </SizeProvider>
      </SizeProvider>
    );
    const { rerender } = render(tree("compact"));
    expect(read().control).toBe(28);
    rerender(tree("default"));
    expect(read().control).toBe(36);
    rerender(tree("compact"));
    expect(read().control).toBe(28);
  });

  it("keeps its own size after setSize when the parent changes", () => {
    function Pick() {
      const { setSize } = useSizeContext();
      return (
        <button type="button" onClick={() => setSize("default")}>
          pick
        </button>
      );
    }
    const tree = (parent: "default" | "compact") => (
      <SizeProvider size={parent}>
        <SizeProvider>
          <Probe />
          <Pick />
        </SizeProvider>
      </SizeProvider>
    );
    const { rerender } = render(tree("compact"));
    fireEvent.click(screen.getByRole("button"));
    expect(read().control).toBe(36);
    rerender(tree("compact"));
    rerender(tree("default"));
    rerender(tree("compact"));
    expect(read().control).toBe(36);
  });

  it("flips data-size when an uncontrolled provider's setSize is called", () => {
    function Toggle() {
      const { size, setSize } = useSizeContext();
      return (
        <button type="button" onClick={() => setSize("compact")}>
          {size}
        </button>
      );
    }
    const { container } = render(
      <SizeProvider>
        <Toggle />
      </SizeProvider>,
    );
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.getAttribute("data-size")).toBe("default");
    fireEvent.click(screen.getByRole("button"));
    expect(wrapper.getAttribute("data-size")).toBe("compact");
    expect(screen.getByRole("button").textContent).toBe("compact");
  });

  it("honours defaultSize and ignores setSize when controlled", () => {
    function Toggle() {
      const { setSize } = useSizeContext();
      return (
        <button type="button" onClick={() => setSize("default")}>
          set
        </button>
      );
    }
    const { container } = render(
      <SizeProvider size="compact">
        <Toggle />
      </SizeProvider>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect((container.firstElementChild as HTMLElement).getAttribute("data-size")).toBe("compact");

    cleanup();
    const second = render(<SizeProvider defaultSize="compact" />);
    expect((second.container.firstElementChild as HTMLElement).getAttribute("data-size")).toBe("compact");
  });
});

describe("resolveSize", () => {
  it("prefers the prop, then the context, then default", () => {
    expect(resolveSize("default", "compact")).toBe("default");
    expect(resolveSize(undefined, "compact")).toBe("compact");
    expect(resolveSize()).toBe("default");
  });
});

describe("sizes.css", () => {
  const css = readFileSync(resolve(__dirname, "sizes.css"), "utf8");
  const mediaIdx = css.indexOf("@media not (pointer: coarse)");

  it("defines the default values on :root", () => {
    const root = css.slice(0, mediaIdx);
    expect(root).toContain(":root");
    for (const decl of ["--control: 36px", "--px: 12px", "--item-px: 8px", "--gap: 8px", "--icon: 16px"]) {
      expect(root).toContain(decl);
    }
  });

  it("re-declares the default values on provider wrappers only, so a default region nested in compact resets", () => {
    const root = css.slice(0, mediaIdx);
    expect(root).toMatch(/:root,\s*\[data-size="default"\]:not\(\[data-slot\]\) \{/);
  });

  it("keeps the compact values inside the fine-pointer media block only", () => {
    expect(mediaIdx).toBeGreaterThan(-1);
    const compact = css.slice(mediaIdx);
    expect(compact).toContain('[data-size="compact"]');
    for (const decl of ["--control: 28px", "--px: 10px", "--item-px: 6px", "--gap: 4px", "--icon: 14px"]) {
      expect(compact).toContain(decl);
      expect(css.slice(0, mediaIdx)).not.toContain(decl);
    }
  });
});
