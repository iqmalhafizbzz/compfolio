"use client";

import { useRef, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { A11yBadge } from "./a11y-badge";
import { CopyButton } from "./copy-button";
import { PreviewFrame, type PreviewWidth } from "./preview-frame";

const VIEWPORTS: { value: PreviewWidth; label: string }[] = [
  { value: "full", label: "Full width" },
  { value: "tablet", label: "Tablet" },
  { value: "mobile", label: "Mobile" },
];

export function ExampleBlock({
  exampleName,
  title,
  code,
  children,
}: {
  exampleName: string;
  title: string;
  code: string;
  children: React.ReactNode;
}) {
  const [width, setWidth] = useState<PreviewWidth>("full");
  const [both, setBoth] = useState(false);
  const preview = useRef<HTMLDivElement>(null);
  return (
    <section data-example={exampleName} className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">{title}</h2>
      <Tabs defaultValue="preview" className="flex-col">
        <TabsList>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="code">Code</TabsTrigger>
        </TabsList>
        <TabsContent value="preview" className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <ToggleGroup
              aria-label="Viewport"
              value={[width]}
              onValueChange={(v) => v[0] && setWidth(v[0] as PreviewWidth)}
              variant="outline"
              size="sm"
            >
              {VIEWPORTS.map(({ value, label }) => (
                <ToggleGroupItem key={value} value={value} aria-label={label}>
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Toggle variant="outline" size="sm" pressed={both} onPressedChange={setBoth} aria-label="Light + dark">
              Light + dark
            </Toggle>
            <div className="ms-auto">
              <A11yBadge target={preview} conditions={`${width}|${both}`} />
            </div>
          </div>
          <div ref={preview} className="overflow-x-auto">
            <PreviewFrame width={width} themes={both ? "both" : "current"}>
              {children}
            </PreviewFrame>
          </div>
        </TabsContent>
        <TabsContent value="code" className="flex flex-col items-end gap-2">
          <CopyButton text={code} size="xs" />
          <pre className="bg-muted w-full overflow-x-auto rounded-lg p-4 text-xs">
            <code>{code}</code>
          </pre>
        </TabsContent>
      </Tabs>
    </section>
  );
}
