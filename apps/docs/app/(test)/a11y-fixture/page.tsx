import { notFound } from "next/navigation";
import { ExampleBlock } from "../../../components/example-block";

// Test-only route (not in nav or docs-data): renders something axe flags inside the real preview and badge.
export default function A11yFixture() {
  // Production builds must not ship a deliberately broken page.
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="flex flex-col gap-6 p-6">
      <ExampleBlock exampleName="Broken" title="Broken" code="<img />">
        {/* eslint-disable-next-line jsx-a11y/alt-text -- deliberately broken: the axe badge test needs a violation */}
        <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width={16} height={16} />
      </ExampleBlock>
      <ExampleBlock exampleName="Clean" title="Clean" code="<p />">
        <p>Nothing to flag.</p>
      </ExampleBlock>
    </main>
  );
}
