// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { AlertDialog, AlertDialogContent, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { SizeProvider } from "@/lib/size-context"
import { useSurface } from "@/lib/surface-context"

afterEach(cleanup)

function Level() {
  return <output data-testid="level">{useSurface()}</output>
}

function Example() {
  return (
    <AlertDialog defaultOpen>
      <AlertDialogContent>
        <AlertDialogTitle>Title</AlertDialogTitle>
        <Level />
      </AlertDialogContent>
    </AlertDialog>
  )
}

const level = async () => (await screen.findByTestId("level")).textContent
const content = async () => (await screen.findByTestId("level")).closest("[data-slot=alert-dialog-content]")!

describe("AlertDialogContent forwards surface", () => {
  it("sits four levels above the page", async () => {
    render(<Example />)
    expect(await level()).toBe("5")
  })

  // Stock AlertDialogContent already uses data-size for its own size prop ("default" | "sm"),
  // so the region's size is not forwarded until that prop is mapped onto the two sizes.
  it("keeps its own size prop on data-size inside a compact region", async () => {
    render(
      <SizeProvider size="compact">
        <Example />
      </SizeProvider>,
    )
    expect((await content()).getAttribute("data-size")).toBe("default")
  })
})
