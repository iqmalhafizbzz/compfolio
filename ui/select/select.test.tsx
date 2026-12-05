// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SizeProvider } from "@/lib/size-context"
import { useSurface } from "@/lib/surface-context"

afterEach(cleanup)

function Level() {
  return <output data-testid="level">{useSurface()}</output>
}

function Example() {
  return (
    <Select defaultOpen defaultValue="a">
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="a">
          <Level />
        </SelectItem>
      </SelectContent>
    </Select>
  )
}

const level = async () => (await screen.findByTestId("level")).textContent
const content = async () => (await screen.findByTestId("level")).closest("[data-slot=select-content]")!

describe("SelectContent forwards size and surface", () => {
  it("is compact when opened from a compact region", async () => {
    render(
      <SizeProvider size="compact">
        <Example />
      </SizeProvider>,
    )
    expect((await content()).getAttribute("data-size")).toBe("compact")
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
