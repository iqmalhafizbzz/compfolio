"use client"

import * as React from "react"
import { FluidHoverHighlight, useFluidHover } from "@/lib/fluid-hover"

const off = "[html[data-fluid-hover=off]_&]:hover:bg-accent"
const item = `${off} flex h-(--control) w-full items-center rounded-md px-(--px) text-start`

function Clicked({ value }: { value: string }) {
  return <output className="text-muted-foreground">Clicked: {value}</output>
}

export function VerticalList() {
  const hover = useFluidHover()
  const [clicked, setClicked] = React.useState("none")
  const labels = ["Profile", "Billing", "Team", "Settings", "Keyboard shortcuts"]
  return (
    <div className="flex flex-col items-start gap-(--gap)">
      {/* The highlight is a div, which a <ul> may not hold, so the container wraps the list. */}
      <div {...hover.containerProps} className="relative isolate w-56 rounded-lg border p-1">
        <FluidHoverHighlight {...hover.highlightProps} />
        <ul className="flex flex-col">
          {labels.map((label, i) => (
            <li key={label}>
              <button type="button" className={item} {...hover.registerItem(i)} onClick={() => setClicked(label)}>
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Clicked value={clicked} />
    </div>
  )
}

export function TabRow() {
  const hover = useFluidHover()
  const [clicked, setClicked] = React.useState("none")
  const labels = ["All", "Unread", "Mentions and replies", "Archived"]
  return (
    <div className="flex flex-col items-start gap-(--gap)">
      <div {...hover.containerProps} className="relative isolate flex flex-wrap gap-(--gap)">
        <FluidHoverHighlight {...hover.highlightProps} />
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={clicked === label}
            className={`${off} flex h-(--control) items-center rounded-md px-(--px) aria-pressed:font-medium`}
            {...hover.registerItem(i)}
            onClick={() => setClicked(label)}
          >
            {label}
          </button>
        ))}
      </div>
      <Clicked value={clicked} />
    </div>
  )
}

export function NearestGrid() {
  const hover = useFluidHover({ nearest: true })
  const [clicked, setClicked] = React.useState("none")
  const labels = ["Inbox", "Drafts", "Sent", "Starred", "Spam", "Trash"]
  return (
    <div className="flex flex-col items-start gap-(--gap)">
      <div {...hover.containerProps} className="relative isolate grid w-full max-w-md grid-cols-3 gap-(--gap)">
        <FluidHoverHighlight {...hover.highlightProps} />
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            className={`${item} justify-center border`}
            {...hover.registerItem(i)}
            onClick={() => setClicked(label)}
          >
            {label}
          </button>
        ))}
      </div>
      <Clicked value={clicked} />
    </div>
  )
}
