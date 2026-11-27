"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import { GETTING_STARTED, SECTION_LABELS } from "../lib/nav-labels";
import type { NavSlice } from "./nav-slice";

export function SiteSearch({ groups }: { groups: NavSlice }) {
  const [open, setOpen] = React.useState(false);
  const [ready, setReady] = React.useState(false);
  const [mac, setMac] = React.useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const router = useRouter();

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    setReady(true);
    setMac(/mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent));
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) requestAnimationFrame(() => trigger.current?.focus());
  }

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <>
      <Button ref={trigger} variant="outline" onClick={() => setOpen(true)} data-ready={ready ? "true" : undefined}>
        <SearchIcon />
        <span className="sr-only sm:not-sr-only">Search</span>
        <Kbd aria-hidden="true" className="hidden text-foreground! sm:inline-flex">{mac ? "⌘K" : "Ctrl K"}</Kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={onOpenChange} title="Search" description="Search every page">
        <Command>
          <CommandInput placeholder="Search pages..." />
          <CommandList>
            <CommandEmpty>No results.</CommandEmpty>
            <CommandGroup heading="Pages">
              {GETTING_STARTED.map((l) => (
                <CommandItem key={l.href} value={l.label} onSelect={() => go(l.href)}>
                  {l.label}
                </CommandItem>
              ))}
            </CommandGroup>
            {groups.map((group) => (
              <CommandGroup key={group.layer} heading={SECTION_LABELS[group.layer] ?? group.label}>
                {group.items.map((item) => (
                  <CommandItem key={item.name} value={`${item.title} ${item.name}`} onSelect={() => go(`/c/${item.name}`)}>
                    {item.title}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
