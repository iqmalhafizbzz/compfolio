"use client";

import * as React from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { playgroundCode } from "../lib/controllable";
import type { ComponentDoc } from "../lib/generated/props";
import { CopyButton } from "./copy-button";
import { Playground, usePlaygroundState } from "./playground";
import { useActivePieceTab } from "./piece-tabs";

const NO_DOC: ComponentDoc = { component: "", inherits: null, playground: false, props: [] };

type Mode = "single" | "variants" | "code";
const MODES: { value: Mode; label: string }[] = [
  { value: "single", label: "Single" },
  { value: "variants", label: "Variants" },
  { value: "code", label: "Code" },
];

/**
 * The Playground tab: Single (live props, or the first example when the piece has nothing to drive), Variants (every
 * example plus the size matrix, passed in as `children`) and Code (the Single view as copyable code). All three views
 * stay mounted; the live prop values live here, so they survive switching views. The right panel's Controls show only
 * while the live preview is on screen (Single or Code on this tab), and go away in Variants.
 */
export function PiecePlayground({
  name,
  title,
  doc,
  single,
  exampleCode,
  children,
}: {
  name: string;
  title: string;
  /** Present when the piece has controllable props: Single is then the live playground. */
  doc: ComponentDoc | null;
  /** Single for a piece without a live playground: its first example, server-rendered. */
  single: React.ReactNode;
  /** Code for that first example. */
  exampleCode: string;
  children: React.ReactNode;
}) {
  const [mode, setMode] = React.useState<Mode>("single");
  const activeTab = useActivePieceTab();
  // Hooks run unconditionally; `doc` is only read when the piece has a live playground.
  const live = usePlaygroundState(doc ?? NO_DOC);
  const code = doc
    ? playgroundCode(doc.component, live.state, live.defaults)
    : exampleCode;
  return (
    <div className="flex flex-col gap-4">
      <ToggleGroup
        aria-label="Playground view"
        value={[mode]}
        onValueChange={(v) => v[0] && setMode(v[0] as Mode)}
        variant="outline"
        size="sm"
        className="self-start"
      >
        {MODES.map(({ value, label }) => (
          <ToggleGroupItem key={value} value={value}>
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {doc ? (
        <Playground
          name={name}
          title={title}
          doc={doc}
          state={live.state}
          set={live.set}
          reset={live.reset}
          controlsActive={activeTab === "playground" && mode !== "variants"}
          hidden={mode !== "single"}
        />
      ) : (
        // Mounted only while selected: the first example also appears in Variants, and its fixed ids must not be duplicated.
        mode === "single" && (
          <div data-single className="flex min-h-24 items-center justify-center rounded-lg border p-6">
            {single}
          </div>
        )
      )}
      <div data-variants hidden={mode !== "variants"} className="flex flex-col gap-10">
        {children}
      </div>
      <div data-code-view hidden={mode !== "code"} className="flex flex-col items-end gap-2">
        <CopyButton text={code} size="xs" />
        <pre className="bg-muted w-full overflow-x-auto rounded-lg p-4 text-xs">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}
