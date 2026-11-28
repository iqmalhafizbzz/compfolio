"use client"

import * as React from "react"

// Each scroll example sits in its own small scroller, because a view timeline follows the nearest scrolling ancestor.
const scroller = "h-40 overflow-auto rounded-lg border p-3"
const card = "rounded-lg border bg-card p-4 text-sm"

export function Landing() {
  return (
    <div data-scroller className={scroller}>
      <p className="mb-2 text-xs text-muted-foreground">Scroll down.</p>
      <div className="h-56" />
      <div data-reveal className={`reveal-landing ${card}`}>
        Landing section: fades in and rises 1.5rem as it enters.
      </div>
    </div>
  )
}

export function Product() {
  return (
    <div data-scroller className={scroller}>
      <p className="mb-2 text-xs text-muted-foreground">Scroll down.</p>
      <div className="h-56" />
      <div data-reveal className={`reveal-product ${card}`}>
        In-app panel: fades in and rises 0.5rem as it enters.
      </div>
    </div>
  )
}

export function Items() {
  const [run, setRun] = React.useState(0)
  return (
    <div className="flex flex-col items-start gap-3">
      <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => setRun((n) => n + 1)}>
        Replay
      </button>
      <ul key={run} data-items className="reveal-items flex w-56 flex-col gap-1 text-sm">
        {["Inbox", "Drafts", "Sent", "Archive", "Spam", "Trash", "Labels", "Settings"].map((label) => (
          <li key={label} className="rounded-md border px-3 py-1">
            {label}
          </li>
        ))}
      </ul>
    </div>
  )
}

// The stock Skeleton is a div with data-slot="skeleton" and animate-pulse; this mirrors it, because a system piece cannot import ui.
export function Swap() {
  const [loading, setLoading] = React.useState(true)
  return (
    <div className="flex flex-col items-start gap-3">
      <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => setLoading((v) => !v)}>
        {loading ? "Finish loading" : "Load again"}
      </button>
      <div data-swap className="reveal-swap flex w-56 flex-col gap-2 text-sm">
        {loading ? (
          <>
            <div data-slot="skeleton" className="h-4 w-full animate-pulse rounded-md bg-muted" />
            <div data-slot="skeleton" className="h-4 w-2/3 animate-pulse rounded-md bg-muted" />
          </>
        ) : (
          <p>Loaded: a short summary of the data that replaced the skeleton.</p>
        )}
      </div>
    </div>
  )
}
