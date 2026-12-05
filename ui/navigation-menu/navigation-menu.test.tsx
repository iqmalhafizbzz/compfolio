// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import { SizeProvider } from "@/lib/size-context"
import { useSurface } from "@/lib/surface-context"

afterEach(cleanup)

function Level() {
  return <output data-testid="level">{useSurface()}</output>
}

function Example() {
  return (
    <NavigationMenu defaultValue="docs">
      <NavigationMenuList>
        <NavigationMenuItem value="docs">
          <NavigationMenuTrigger>Docs</NavigationMenuTrigger>
          <NavigationMenuContent>
            <Level />
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  )
}

const level = async () => (await screen.findByTestId("level")).textContent
const popup = async () => (await screen.findByTestId("level")).closest(".cn-navigation-menu-popup")!

describe("NavigationMenuContent forwards surface", () => {
  // The popup is rendered by NavigationMenu, which has no "use client" (it stays usable in server
  // components), so it cannot read the size context yet. See the Phase 4c task-2 report.
  it.todo("is compact when opened from a compact region")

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
    expect((await popup()).hasAttribute("data-size")).toBe(false)
    expect(await level()).toBe("3")
  })
})
