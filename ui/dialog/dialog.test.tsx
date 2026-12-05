// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { SizeProvider } from "@/lib/size-context"
import { useSurface } from "@/lib/surface-context"

afterEach(cleanup)

function Level() {
  return <output data-testid="level">{useSurface()}</output>
}

function Example() {
  return (
    <Dialog defaultOpen>
      <DialogContent>
        <DialogTitle>Title</DialogTitle>
        <Level />
      </DialogContent>
    </Dialog>
  )
}

const level = async () => (await screen.findByTestId("level")).textContent
const content = async () => (await screen.findByTestId("level")).closest("[data-slot=dialog-content]")!

describe("DialogContent forwards size and surface", () => {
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
