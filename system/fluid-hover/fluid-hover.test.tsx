// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FluidHoverHighlight, nearestIndex, useFluidHover } from "./fluid-hover";

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-fluid-hover");
  vi.unstubAllGlobals();
});

const r = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });

describe("nearestIndex", () => {
  it("returns the rect the point is inside", () => {
    expect(nearestIndex([r(0, 0, 10, 10), r(20, 0, 30, 10)], { x: 25, y: 5 })).toBe(1);
  });

  it("measures distance to the edges, not the centre", () => {
    // A wide rect whose centre is far away but whose edge is 2px off beats a small rect 4px off.
    const rects = [r(0, 0, 10, 10), r(16, 0, 400, 10)];
    expect(nearestIndex(rects, { x: 14, y: 5 })).toBe(1);
  });

  it("uses both axes for a diagonal gap", () => {
    const rects = [r(0, 0, 10, 10), r(20, 20, 30, 30)];
    expect(nearestIndex(rects, { x: 12, y: 12 })).toBe(0);
    expect(nearestIndex(rects, { x: 19, y: 19 })).toBe(1);
  });

  it("breaks ties towards the lower index", () => {
    expect(nearestIndex([r(0, 0, 10, 10), r(20, 0, 30, 10)], { x: 15, y: 5 })).toBe(0);
  });

  it("returns -1 for no rects", () => {
    expect(nearestIndex([], { x: 0, y: 0 })).toBe(-1);
  });
});

function List({
  nearest,
  onPick,
  labels = ["One", "Two", "Three"],
}: {
  nearest?: boolean;
  onPick?: (label: string) => void;
  labels?: string[];
}) {
  const hover = useFluidHover({ nearest });
  return (
    <div data-testid="container" {...hover.containerProps}>
      <FluidHoverHighlight {...hover.highlightProps} />
      {labels.map((label, i) => (
        <button key={label} type="button" {...hover.registerItem(i)} onClick={() => onPick?.(label)}>
          {label}
        </button>
      ))}
      <output data-testid="active">{String(hover.activeIndex)}</output>
    </div>
  );
}

const highlight = () => document.querySelector<HTMLElement>('[data-slot="fluid-hover-highlight"]')!;
const move = (el: Element, pointerType: string, init: Partial<PointerEventInit> = {}) =>
  fireEvent.pointerMove(el, { pointerType, bubbles: true, ...init });

/** jsdom has no layout: give elements fixed viewport rects. */
function stubRect(el: Element, left: number, top: number, width: number, height: number) {
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue({
    left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}),
  } as DOMRect);
}

describe("useFluidHover", () => {
  it("renders one aria-hidden highlight, hidden at rest", () => {
    render(<List />);
    expect(highlight().getAttribute("aria-hidden")).toBe("true");
    expect(highlight().dataset.state).toBe("hidden");
    expect(screen.getByTestId("active").textContent).toBe("null");
  });

  it("fades in on mouse entry, then slides between items, then fades out on leave", () => {
    render(<List />);
    move(screen.getByText("Two"), "mouse");
    expect(highlight().dataset.state).toBe("visible");
    expect(highlight().dataset.motion).toBe("fade");
    expect(screen.getByTestId("active").textContent).toBe("1");

    move(screen.getByText("Three"), "mouse");
    expect(highlight().dataset.motion).toBe("slide");
    expect(screen.getByTestId("active").textContent).toBe("2");

    fireEvent.pointerLeave(screen.getByTestId("container"), { pointerType: "mouse" });
    expect(highlight().dataset.state).toBe("hidden");
    expect(highlight().dataset.motion).toBe("fade");
    expect(screen.getByTestId("active").textContent).toBe("null");
  });

  it("sizes and places the highlight from the item's measured rect", () => {
    render(<List />);
    stubRect(screen.getByTestId("container"), 100, 50, 300, 200);
    stubRect(screen.getByText("Two"), 110, 90, 120, 36);
    move(screen.getByText("Two"), "mouse");
    const style = highlight().style;
    expect(style.width).toBe("120px");
    expect(style.height).toBe("36px");
    expect(style.transform).toBe("translate(10px, 40px)");
  });

  it("ignores touch and pen pointers entirely", () => {
    render(<List />);
    move(screen.getByText("Two"), "touch");
    move(screen.getByText("Two"), "pen");
    expect(highlight().dataset.state).toBe("hidden");
    expect(screen.getByTestId("active").textContent).toBe("null");
  });

  it("keyboard focus snaps with no fade and no slide", () => {
    render(<List />);
    act(() => screen.getByText("Three").focus());
    expect(highlight().dataset.state).toBe("visible");
    expect(highlight().dataset.motion).toBe("none");
    expect(screen.getByTestId("active").textContent).toBe("2");
  });

  it("hides with no animation when keyboard focus leaves the container", () => {
    render(
      <>
        <List />
        <button type="button">Outside</button>
      </>,
    );
    act(() => screen.getByText("Three").focus());
    act(() => screen.getByText("Outside").focus());
    expect(highlight().dataset.state).toBe("hidden");
    expect(highlight().dataset.motion).toBe("none");
  });

  it("hides when the highlighted item unmounts", () => {
    const { rerender } = render(<List labels={["One", "Two", "Three"]} />);
    move(screen.getByText("Three"), "mouse");
    expect(highlight().dataset.state).toBe("visible");
    rerender(<List labels={["One", "Two"]} />);
    expect(highlight().dataset.state).toBe("hidden");
    expect(screen.getByTestId("active").textContent).toBe("null");
  });

  it("does not re-measure while the pointer stays on the same item", () => {
    render(<List />);
    const two = screen.getByText("Two");
    stubRect(two, 0, 0, 80, 40);
    move(two, "mouse");
    const spy = vi.spyOn(two, "getBoundingClientRect");
    spy.mockClear();
    move(two, "mouse");
    move(two, "mouse");
    expect(spy).not.toHaveBeenCalled();
  });

  it("a mouse leaving does not hide a highlight that keyboard focus placed", () => {
    render(<List />);
    act(() => screen.getByText("Two").focus());
    fireEvent.pointerLeave(screen.getByTestId("container"), { pointerType: "mouse" });
    expect(highlight().dataset.state).toBe("visible");
  });

  it("blur does not hide a mouse-placed highlight, even after a resize snapped it", () => {
    let resized: () => void = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: () => void) {
          resized = cb;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    render(
      <>
        <List />
        <button type="button">Outside</button>
      </>,
    );
    const two = screen.getByText("Two");
    stubRect(two, 0, 0, 80, 40);
    move(two, "mouse");
    stubRect(two, 0, 0, 120, 40);
    act(() => resized());
    expect(highlight().dataset.motion).toBe("none");
    expect(highlight().style.width).toBe("120px");
    fireEvent.blur(two, { relatedTarget: screen.getByText("Outside") });
    expect(highlight().dataset.state).toBe("visible");
  });

  it("a mouse pointerover (a wheel scroll under a still mouse) moves the highlight like a pointermove", () => {
    render(<List />);
    fireEvent.pointerOver(screen.getByText("Two"), { pointerType: "mouse" });
    expect(screen.getByTestId("active").textContent).toBe("1");
    fireEvent.pointerOver(screen.getByText("Three"), { pointerType: "mouse" });
    expect(screen.getByTestId("active").textContent).toBe("2");
    fireEvent.pointerOver(screen.getByText("One"), { pointerType: "touch" });
    expect(screen.getByTestId("active").textContent).toBe("2");
  });

  describe("box refresh", () => {
    function Scrolling() {
      const hover = useFluidHover();
      return (
        <div data-testid="container" {...hover.containerProps}>
          <FluidHoverHighlight {...hover.highlightProps} />
          <div data-testid="viewport">
            {["One", "Two", "Three"].map((label, i) => (
              <button key={label} type="button" {...hover.registerItem(i)}>
                {label}
              </button>
            ))}
          </div>
          <output data-testid="active">{String(hover.activeIndex)}</output>
        </div>
      );
    }
    const layout = (offset: number) => {
      ["One", "Two", "Three"].forEach((label, i) => stubRect(screen.getByText(label), 0, i * 40 - offset, 80, 40));
    };

    it("an inner element scrolling drops the cached boxes and re-targets under the still mouse", () => {
      render(<Scrolling />);
      stubRect(screen.getByTestId("container"), 0, 0, 80, 120);
      layout(0);
      move(screen.getByText("Two"), "mouse", { clientX: 40, clientY: 60 });
      expect(highlight().style.transform).toBe("translate(0px, 40px)");

      layout(30); // the viewport scrolled 30px: Three is now under the mouse at y 60
      const spy = vi.spyOn(screen.getByText("Three"), "getBoundingClientRect");
      fireEvent.scroll(screen.getByTestId("viewport"));
      expect(spy).toHaveBeenCalled();
      expect(screen.getByTestId("active").textContent).toBe("2");
      expect(highlight().style.transform).toBe("translate(0px, 50px)");
      expect(highlight().dataset.motion).toBe("none");
    });

    it("an inner scroll keeps a keyboard-placed highlight on its item's new box", () => {
      render(<Scrolling />);
      stubRect(screen.getByTestId("container"), 0, 0, 80, 120);
      layout(0);
      act(() => screen.getByText("Two").focus());
      layout(30);
      fireEvent.scroll(screen.getByTestId("viewport"));
      expect(screen.getByTestId("active").textContent).toBe("1");
      expect(highlight().style.transform).toBe("translate(0px, 10px)");
    });

    // jsdom has no AnimationEvent (React then listens for the prefixed name), so animationend is covered in e2e.
    it("an item's transitionend refreshes the boxes; the highlight's own does not", () => {
      render(<Scrolling />);
      stubRect(screen.getByTestId("container"), 0, 0, 80, 120);
      layout(0);
      move(screen.getByText("Two"), "mouse", { clientX: 40, clientY: 60 });
      const two = screen.getByText("Two");
      stubRect(two, 0, 44, 80, 40); // it finished animating in 4px lower
      const spy = vi.spyOn(two, "getBoundingClientRect");
      spy.mockClear();
      fireEvent.transitionEnd(highlight());
      expect(spy).not.toHaveBeenCalled();
      fireEvent.transitionEnd(two);
      expect(highlight().style.transform).toBe("translate(0px, 44px)");
    });
  });

  describe('with <html data-fluid-hover="off">', () => {
    beforeEach(() => document.documentElement.setAttribute("data-fluid-hover", "off"));

    it("never shows the highlight", () => {
      render(<List />);
      move(screen.getByText("Two"), "mouse");
      act(() => screen.getByText("Three").focus());
      expect(highlight().dataset.state).toBe("hidden");
    });
  });

  describe("gaps", () => {
    function layout() {
      stubRect(screen.getByTestId("container"), 0, 0, 300, 40);
      stubRect(screen.getByText("One"), 0, 0, 80, 40);
      stubRect(screen.getByText("Two"), 100, 0, 80, 40);
      stubRect(screen.getByText("Three"), 200, 0, 80, 40);
    }

    it("nearest: hovering a gap moves the highlight to the nearest item", () => {
      render(<List nearest />);
      layout();
      move(screen.getByTestId("container"), "mouse", { clientX: 95, clientY: 20 });
      expect(highlight().dataset.state).toBe("visible");
      expect(screen.getByTestId("active").textContent).toBe("1");
    });

    it("nearest: a mouse click in a gap clicks the nearest item", () => {
      const onPick = vi.fn();
      render(<List nearest onPick={onPick} />);
      layout();
      const container = screen.getByTestId("container");
      fireEvent.pointerDown(container, { pointerType: "mouse", clientX: 84, clientY: 20 });
      fireEvent.click(container, { clientX: 84, clientY: 20, detail: 1 });
      expect(onPick).toHaveBeenCalledExactlyOnceWith("One");
    });

    it("nearest: a touch tap in a gap clicks nothing", () => {
      const onPick = vi.fn();
      render(<List nearest onPick={onPick} />);
      layout();
      const container = screen.getByTestId("container");
      fireEvent.pointerDown(container, { pointerType: "touch", clientX: 84, clientY: 20 });
      fireEvent.click(container, { clientX: 84, clientY: 20, detail: 1 });
      expect(onPick).not.toHaveBeenCalled();
    });

    it("without nearest: a gap neither moves the highlight nor routes a click", () => {
      const onPick = vi.fn();
      render(<List onPick={onPick} />);
      layout();
      const container = screen.getByTestId("container");
      move(container, "mouse", { clientX: 95, clientY: 20 });
      expect(highlight().dataset.state).toBe("hidden");
      fireEvent.pointerDown(container, { pointerType: "mouse", clientX: 84, clientY: 20 });
      fireEvent.click(container, { clientX: 84, clientY: 20, detail: 1 });
      expect(onPick).not.toHaveBeenCalled();
    });

    it("a press on one item released on another (or in a gap) routes nothing", () => {
      const onPick = vi.fn();
      render(<List nearest onPick={onPick} />);
      layout();
      const container = screen.getByTestId("container");
      fireEvent.pointerDown(screen.getByText("One"), { pointerType: "mouse", clientX: 40, clientY: 20 });
      fireEvent.click(container, { clientX: 84, clientY: 20, detail: 1 }); // released in the gap
      expect(onPick).not.toHaveBeenCalled();
    });

    it("a press in a gap released in a different gap routes nothing", () => {
      const onPick = vi.fn();
      render(<List nearest onPick={onPick} />);
      layout();
      const container = screen.getByTestId("container");
      fireEvent.pointerDown(container, { pointerType: "mouse", clientX: 84, clientY: 20 });
      fireEvent.click(container, { clientX: 196, clientY: 20, detail: 1 });
      expect(onPick).not.toHaveBeenCalled();
    });

    it("a keyboard-generated click (detail 0) is not routed", () => {
      const onPick = vi.fn();
      render(<List nearest onPick={onPick} />);
      layout();
      const container = screen.getByTestId("container");
      fireEvent.pointerDown(container, { pointerType: "mouse", clientX: 84, clientY: 20 });
      fireEvent.click(container, { clientX: 84, clientY: 20, detail: 0 });
      expect(onPick).not.toHaveBeenCalled();
    });

    it('routes nothing when <html data-fluid-hover="off">', () => {
      document.documentElement.setAttribute("data-fluid-hover", "off");
      const onPick = vi.fn();
      render(<List nearest onPick={onPick} />);
      layout();
      const container = screen.getByTestId("container");
      fireEvent.pointerDown(container, { pointerType: "mouse", clientX: 84, clientY: 20 });
      fireEvent.click(container, { clientX: 84, clientY: 20, detail: 1 });
      expect(onPick).not.toHaveBeenCalled();
    });

    describe("a press on a control inside the container is not a gap press", () => {
      function WithControls({ onPick }: { onPick: (label: string) => void }) {
        const hover = useFluidHover({ nearest: true });
        return (
          <div data-testid="container" {...hover.containerProps}>
            <FluidHoverHighlight {...hover.highlightProps} />
            <input data-testid="search" aria-label="Search" />
            {["One", "Two", "Three"].map((label, i) => (
              <button key={label} type="button" {...hover.registerItem(i)} onClick={() => onPick(label)}>
                {label}
              </button>
            ))}
            <div data-testid="scrollbar" data-slot="scroll-area-scrollbar">
              <div data-testid="track" />
            </div>
          </div>
        );
      }
      const pressAndClick = (el: Element, x: number) => {
        fireEvent.pointerDown(el, { pointerType: "mouse", clientX: x, clientY: 20 });
        fireEvent.click(el, { clientX: x, clientY: 20, detail: 1 });
      };

      it("a click in an input routes nothing", () => {
        const onPick = vi.fn();
        render(<WithControls onPick={onPick} />);
        layout();
        pressAndClick(screen.getByTestId("search"), 84);
        expect(onPick).not.toHaveBeenCalled();
      });

      it("a click on a scrollbar track routes nothing", () => {
        const onPick = vi.fn();
        render(<WithControls onPick={onPick} />);
        layout();
        pressAndClick(screen.getByTestId("track"), 84);
        expect(onPick).not.toHaveBeenCalled();
      });

      it("a click in a true gap is still routed", () => {
        const onPick = vi.fn();
        render(<WithControls onPick={onPick} />);
        layout();
        pressAndClick(screen.getByTestId("container"), 84);
        expect(onPick).toHaveBeenCalledExactlyOnceWith("One");
      });
    });

    it("a click on an item is not routed a second time", () => {
      const onPick = vi.fn();
      render(<List nearest onPick={onPick} />);
      layout();
      fireEvent.pointerDown(screen.getByText("Two"), { pointerType: "mouse" });
      fireEvent.click(screen.getByText("Two"), { detail: 1 });
      expect(onPick).toHaveBeenCalledExactlyOnceWith("Two");
    });
  });
});
