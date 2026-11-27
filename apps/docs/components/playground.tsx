"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { controllable } from "../lib/controllable";
import { componentIndex } from "../lib/component-index";
import type { ComponentDoc, PropDoc } from "../lib/generated/props";
import { RightPanelPortal } from "./right-panel";

type Value = string | boolean | undefined;

/** Elements that cannot take children. */
const VOID = new Set(["input", "img", "hr", "br"]);

class PreviewBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p className="text-muted-foreground text-sm">Playground unavailable for this component</p>
    ) : (
      this.props.children
    );
  }
}

const lazyCache = new Map<string, React.LazyExoticComponent<React.ComponentType<Record<string, unknown>>>>();
function lazyComponent(name: string) {
  let c = lazyCache.get(name);
  if (!c) {
    c = React.lazy(componentIndex[name]);
    lazyCache.set(name, c);
  }
  return c;
}

function initial(props: PropDoc[]): Record<string, Value> {
  return Object.fromEntries(
    props.filter(controllable).map((p) => [
      p.name,
      p.type === "boolean" ? p.defaultValue === "true" : (p.defaultValue ?? undefined),
    ]),
  );
}

export type PlaygroundState = Record<string, Value>;

/** Live prop values for a piece's Playground; held by the parent so they survive switching views. */
export function usePlaygroundState(doc: ComponentDoc) {
  const [state, setState] = React.useState<PlaygroundState>(() => initial(doc.props));
  const set = React.useCallback((key: string, value: Value) => setState((s) => ({ ...s, [key]: value })), []);
  const reset = React.useCallback(() => setState(initial(doc.props)), [doc]);
  return { state, set, reset, defaults: React.useMemo(() => initial(doc.props), [doc]) };
}

export function Playground({
  name,
  title,
  doc,
  state,
  set,
  reset,
  controlsActive,
  hidden,
}: {
  name: string;
  title: string;
  doc: ComponentDoc;
  state: PlaygroundState;
  set: (key: string, value: Value) => void;
  reset: () => void;
  /** Whether the controls are shown in the right panel (only while the live preview is the thing on screen). */
  controlsActive: boolean;
  hidden: boolean;
}) {
  const controls = doc.props.filter(controllable);
  const Component = lazyComponent(name);
  const passed = Object.fromEntries(Object.entries(state).filter(([, v]) => v !== undefined && v !== ""));
  const hasChildren = !(doc.inherits?.kind === "element" && VOID.has(doc.inherits.name));
  return (
    <section id="playground-preview" data-playground hidden={hidden} className="flex flex-col gap-2">
      <h2 className="text-lg font-medium">Playground</h2>
      <div className="flex min-h-24 items-center justify-center rounded-lg border p-6">
        <PreviewBoundary>
          <React.Suspense fallback={null}>
            <Component {...passed}>{hasChildren ? title : undefined}</Component>
          </React.Suspense>
        </PreviewBoundary>
      </div>
      {controlsActive && (
      <RightPanelPortal slot="controls">
        <div data-playground-controls className="flex flex-col gap-4">
          <h2 className="text-sm font-medium">Playground</h2>
          {controls.map((p) => {
            const id = `pg-${p.name}`;
            return (
              <div key={p.name} className="flex flex-col gap-2">
                <Label htmlFor={id}>{p.name}</Label>
                {p.options ? (
                  <Select
                    items={p.options.map((o) => ({ label: o, value: o }))}
                    value={(state[p.name] as string | undefined) ?? null}
                    onValueChange={(v) => set(p.name, v ?? undefined)}
                  >
                    <SelectTrigger id={id} aria-label={p.name} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {p.options.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : p.type === "boolean" ? (
                  <Switch id={id} checked={state[p.name] === true} onCheckedChange={(v) => set(p.name, v)} />
                ) : (
                  <Input id={id} value={(state[p.name] as string | undefined) ?? ""} onChange={(e) => set(p.name, e.target.value)} />
                )}
              </div>
            );
          })}
          <Button variant="outline" size="sm" onClick={reset}>
            Reset
          </Button>
        </div>
      </RightPanelPortal>
      )}
    </section>
  );
}
