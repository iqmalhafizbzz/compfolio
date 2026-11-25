"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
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

function SidebarNav({ groups }: { groups: NavSlice }) {
  return (
    <nav aria-label="Sidebar" className="flex flex-col gap-4 p-4">
      <div className="flex flex-col">
        <NavLink href="/">Introduction</NavLink>
        <NavLink href="/changelog">Changelog</NavLink>
      </div>
      {groups.map((group) => (
        <div key={group.layer} className="flex flex-col gap-1">
          <Separator />
          <h2 className="text-muted-foreground px-2 pt-2 text-xs font-medium">
            {group.label} ({group.items.length})
          </h2>
          {group.items.map((item) => (
            <NavLink key={item.name} href={`/c/${item.name}`}>
              {item.title}
              <Badge variant={item.status === "stock" ? "outline" : "secondary"}>{item.status}</Badge>
            </NavLink>
          ))}
        </div>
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
