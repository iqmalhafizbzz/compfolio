"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import { normalize, searchPieces, type SearchEntry, type SearchHit } from "../../../packages/mcp/src/search";
import { GETTING_STARTED, groupLabel } from "../lib/nav-labels";
import type { NavSlice } from "./nav-slice";

/**
 * ⌘K search. With no query it lists every page by sidebar group; with a query it shows the shared ranking
 * (`packages/mcp/src/search.ts`, the same one the MCP `search_components` tool uses): Matches, then Related, then pages.
 * cmdk's own filter is off so the ranked order is kept.
 */
export function SiteSearch({ groups, entries }: { groups: NavSlice; entries: SearchEntry[] }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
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

  const q = query.trim();
  const results = React.useMemo(() => (q ? searchPieces(q, entries) : null), [q, entries]);
  const pages = q ? GETTING_STARTED.filter((l) => normalize(l.label).includes(normalize(q))) : GETTING_STARTED;
  // An exact page name is an exact name too: "rules" lists the Rules page before anything related.
  const pageFirst = pages.some((l) => normalize(l.label) === normalize(q));

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setQuery("");
    if (!next) requestAnimationFrame(() => trigger.current?.focus());
  }

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  const hits = (heading: string, list: SearchHit[], showWhy: boolean) =>
    list.length > 0 && (
      <CommandGroup heading={heading}>
        {list.map((hit) => (
          <CommandItem key={hit.name} value={`piece:${hit.name}`} onSelect={() => go(`/c/${hit.name}`)}>
            {hit.title}
            {showWhy && <span className="text-muted-foreground ml-auto text-xs">{hit.why}</span>}
          </CommandItem>
        ))}
      </CommandGroup>
    );

  const pageGroup = pages.length > 0 && (
    <CommandGroup heading="Pages">
      {pages.map((l) => (
        <CommandItem key={l.href} value={`page:${l.href}`} onSelect={() => go(l.href)}>
          {l.label}
        </CommandItem>
      ))}
    </CommandGroup>
  );

  return (
    <>
      <Button ref={trigger} variant="outline" onClick={() => setOpen(true)} data-ready={ready ? "true" : undefined}>
        <SearchIcon />
        <span className="sr-only sm:not-sr-only">Search</span>
        <Kbd aria-hidden="true" className="hidden text-foreground! sm:inline-flex">{mac ? "⌘K" : "Ctrl K"}</Kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={onOpenChange} title="Search" description="Search every page">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search pages..." value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty>No results for &quot;{q}&quot;.</CommandEmpty>
            {results ? (
              <>
                {pageFirst && pageGroup}
                {hits("Matches", results.matches, false)}
                {hits("Related", results.related, true)}
                {!pageFirst && pageGroup}
              </>
            ) : (
              <>
                {pageGroup}
                {groups.map((group) => (
                  <CommandGroup key={group.id} heading={groupLabel(group)}>
                    {group.items.map((item) => (
                      <CommandItem key={item.name} value={`piece:${item.name}`} onSelect={() => go(`/c/${item.name}`)}>
                        {item.title}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))}
              </>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
