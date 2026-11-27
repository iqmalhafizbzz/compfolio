"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDownIcon, MenuIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SIDEBAR_KEY, readOpenSections, type SectionId } from "../lib/sidebar-state";
import type { NavSlice } from "./nav-slice";

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const current = pathname === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="hover:bg-muted aria-[current=page]:bg-muted flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm aria-[current=page]:font-medium"
    >
      {children}
    </Link>
  );
}

const SECTION_LABELS: Record<string, string> = { system: "System", ui: "Components", composite: "Composites" };
const GETTING_STARTED = [
  { href: "/", label: "Introduction" },
  { href: "/changelog", label: "Changelog" },
  { href: "/rules", label: "Rules" },
];

/** Open/closed state per section. Renders all open (as the server does), then applies the saved state after hydration. */
function useOpenSections() {
  const [open, setOpen] = React.useState(() => readOpenSections(null));
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    try {
      setOpen(readOpenSections(localStorage.getItem(SIDEBAR_KEY)));
    } catch {
      /* storage unavailable: everything stays open */
    }
    setReady(true);
  }, []);
  const setSection = React.useCallback(
    (id: SectionId, next: boolean) => {
      const merged = { ...open, [id]: next };
      setOpen(merged);
      try {
        localStorage.setItem(SIDEBAR_KEY, JSON.stringify(merged));
      } catch {
        /* storage unavailable: lasts for this page view only */
      }
    },
    [open],
  );
  return [open, setSection, ready] as const;
}

function Section({
  id,
  label,
  count,
  open,
  onOpenChange,
  children,
}: {
  id: SectionId;
  label: string;
  count: number;
  open: boolean;
  onOpenChange: (id: SectionId, open: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <Collapsible open={open} onOpenChange={(next) => onOpenChange(id, next)} className="flex flex-col gap-1">
      <CollapsibleTrigger className="text-muted-foreground hover:bg-muted flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs font-medium">
        <span>
          {label} ({count})
        </span>
        <ChevronDownIcon className="size-4 in-aria-[expanded=false]:-rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function SidebarNav({ groups }: { groups: NavSlice }) {
  const pathname = usePathname();
  const [saved, toggle, ready] = useOpenSections();
  const currentPiece = pathname.startsWith("/c/") ? pathname.slice(3) : null;
  const currentLayer = currentPiece ? groups.find((g) => g.items.some((i) => i.name === currentPiece))?.layer : undefined;
  const currentSection: SectionId | undefined = currentLayer
    ? (currentLayer as SectionId)
    : GETTING_STARTED.some((l) => l.href === pathname)
      ? "getting-started"
      : undefined;
  // Navigating into a section opens it; after that the user can collapse it again until the next navigation.
  React.useEffect(() => {
    if (ready && currentSection && !saved[currentSection]) toggle(currentSection, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on navigation only, not on the saved state
  }, [pathname, currentSection, ready]);
  const isOpen = (id: SectionId) => saved[id];
  return (
    <nav aria-label="Sidebar" className="flex flex-col gap-2 p-4">
      <Section id="getting-started" label="Getting started" count={GETTING_STARTED.length} open={isOpen("getting-started")} onOpenChange={toggle}>
        {GETTING_STARTED.map((l) => (
          <NavLink key={l.href} href={l.href}>
            {l.label}
          </NavLink>
        ))}
      </Section>
      {groups
        .filter((group) => group.items.length > 0)
        .map((group) => (
          <Section
            key={group.layer}
            id={group.layer as SectionId}
            label={SECTION_LABELS[group.layer] ?? group.label}
            count={group.items.length}
            open={isOpen(group.layer as SectionId)}
            onOpenChange={toggle}
          >
            {group.items.map((item) => (
              <NavLink key={item.name} href={`/c/${item.name}`}>
                {item.title}
                <Badge variant={item.status === "stock" ? "outline" : "secondary"}>{item.status}</Badge>
              </NavLink>
            ))}
          </Section>
        ))}
    </nav>
  );
}

export function SiteSidebar({ groups }: { groups: NavSlice }) {
  return (
    <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 border-r md:block">
      <ScrollArea className="h-full">
        <SidebarNav groups={groups} />
      </ScrollArea>
    </aside>
  );
}

export function MobileSidebar({ groups }: { groups: NavSlice }) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  React.useEffect(() => setOpen(false), [pathname]);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" size="icon" className="md:hidden" aria-label="Open menu" />}>
        <MenuIcon />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="sr-only">
          <SheetTitle>Menu</SheetTitle>
          <SheetDescription>Browse pages</SheetDescription>
        </SheetHeader>
        <ScrollArea className="h-full">
          <SidebarNav groups={groups} />
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
