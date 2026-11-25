import { copyPrompt, installCommand } from "../lib/install";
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
      <p className="text-muted-foreground text-xs">The registry goes live in Phase 5.</p>
    </div>
  );
}
