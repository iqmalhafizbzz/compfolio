// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FluidHoverHighlight, nearestIndex, useFluidHover } from "./fluid-hover";

afterEach(cleanup);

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

function List({ nearest, onPick }: { nearest?: boolean; onPick?: (label: string) => void }) {
  const hover = useFluidHover({ nearest });
  const labels = ["One", "Two", "Three"];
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
      fireEvent.click(container, { clientX: 84, clientY: 20 });
      expect(onPick).toHaveBeenCalledExactlyOnceWith("One");
    });

    it("nearest: a touch tap in a gap clicks nothing", () => {
      const onPick = vi.fn();
      render(<List nearest onPick={onPick} />);
      layout();
      const container = screen.getByTestId("container");
      fireEvent.pointerDown(container, { pointerType: "touch", clientX: 84, clientY: 20 });
      fireEvent.click(container, { clientX: 84, clientY: 20 });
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
      fireEvent.click(container, { clientX: 84, clientY: 20 });
      expect(onPick).not.toHaveBeenCalled();
    });

    it("a click on an item is not routed a second time", () => {
      const onPick = vi.fn();
      render(<List nearest onPick={onPick} />);
      layout();
      fireEvent.pointerDown(screen.getByText("Two"), { pointerType: "mouse" });
      fireEvent.click(screen.getByText("Two"));
      expect(onPick).toHaveBeenCalledExactlyOnceWith("Two");
    });
  });
});
