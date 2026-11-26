import { copyPrompt, installCommand, registriesEntry } from "../lib/install";
import { CopyButton } from "./copy-button";

export function InstallBlock({ name, title }: { name: string; title: string }) {
  const command = installCommand(name);
  const prompt = copyPrompt(name, title);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <code className="bg-muted rounded-md px-3 py-1.5 text-sm">{command}</code>
        <CopyButton text={command} label="Copy command" />
        <CopyButton text={prompt} label="Copy prompt" />
      </div>
      <details className="text-sm">
        <summary className="text-muted-foreground cursor-pointer text-xs">One-time setup: add the registry to components.json</summary>
        <pre className="bg-muted mt-2 overflow-x-auto rounded-md p-3 text-xs">{registriesEntry}</pre>
      </details>
    </div>
  );
}
