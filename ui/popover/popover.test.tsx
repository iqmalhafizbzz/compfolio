// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { SizeProvider } from "@/lib/size-context"
import { useSurface } from "@/lib/surface-context"

afterEach(cleanup)

function Level() {
  return <output data-testid="level">{useSurface()}</output>
}

function Example() {
  return (
    <Popover defaultOpen>
      <PopoverTrigger>Open</PopoverTrigger>
      <PopoverContent>
        <Level />
      </PopoverContent>
    </Popover>
  )
}

const level = async () => (await screen.findByTestId("level")).textContent
const content = async () => (await screen.findByTestId("level")).closest("[data-slot=popover-content]")!

describe("PopoverContent forwards size and surface", () => {
  it("is compact when opened from a compact region", async () => {
    render(
      <SizeProvider size="compact">
        <Example />
      </SizeProvider>,
    )
    expect((await content()).getAttribute("data-size")).toBe("compact")
  })

  it("adds no data-size when opened from a default region nested in a compact one", async () => {
    render(
      <SizeProvider size="compact">
        <SizeProvider size="default">
          <Example />
        </SizeProvider>
      </SizeProvider>,
    )
    expect((await content()).hasAttribute("data-size")).toBe(false)
  })

  it("sits two levels above a dialog (1 + 4 + 2)", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <Example />
        </DialogContent>
      </Dialog>,
    )
    expect(await level()).toBe("7")
  })

  it("adds no data-size in the default size and sits two levels above the page", async () => {
    render(
      <SizeProvider>
        <Example />
      </SizeProvider>,
    )
    expect((await content()).hasAttribute("data-size")).toBe(false)
    expect(await level()).toBe("3")
  })
})
