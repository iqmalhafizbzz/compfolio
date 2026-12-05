// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { Command, CommandDialog, CommandInput, CommandList } from "@/components/ui/command"
import { SizeProvider } from "@/lib/size-context"
import { useSurface } from "@/lib/surface-context"

afterEach(cleanup)

// cmdk measures its list; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver
Element.prototype.scrollIntoView ??= () => {}

function Level() {
  return <output data-testid="level">{useSurface()}</output>
}

function Example() {
  return (
    <CommandDialog defaultOpen>
      <Command>
        <CommandInput />
        <CommandList>
          <Level />
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

const level = async () => (await screen.findByTestId("level")).textContent
const content = async () => (await screen.findByTestId("level")).closest("[data-slot=dialog-content]")!

describe("CommandDialog forwards size and surface", () => {
  it("is compact when opened from a compact region", async () => {
    render(
      <SizeProvider size="compact">
        <Example />
      </SizeProvider>,
    )
    expect((await content()).getAttribute("data-size")).toBe("compact")
  })

  it("adds no data-size in the default size and sits four levels above the page", async () => {
    render(
      <SizeProvider>
        <Example />
      </SizeProvider>,
    )
    expect((await content()).hasAttribute("data-size")).toBe(false)
    expect(await level()).toBe("5")
  })
})
