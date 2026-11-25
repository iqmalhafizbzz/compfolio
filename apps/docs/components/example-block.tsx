"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CopyButton } from "./copy-button";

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
  return (
    <section data-example={exampleName} className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">{title}</h2>
      <Tabs defaultValue="preview">
        <TabsList>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="code">Code</TabsTrigger>
        </TabsList>
        <TabsContent value="preview" className="rounded-lg border p-4">
          {children}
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
