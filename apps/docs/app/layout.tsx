import type { Metadata } from "next";
import Link from "next/link";
import { Providers } from "../components/providers";
import { MakeItYours } from "../components/make-it-yours";
import { RightPanel, RightPanelProvider } from "../components/right-panel";
import { MobileSidebar, SiteSidebar } from "../components/site-sidebar";
import { SiteSearch } from "../components/site-search";
import { ThemeToggle } from "../components/theme-toggle";
import type { NavSlice } from "../components/nav-slice";
import { ACCEPTED_VERSIONS, KNOWN_VARS } from "../lib/make-it-yours";
import { NON_DEFAULT_TABS, PIECE_PATH_PREFIX } from "../lib/piece-tab";
import { nav, order, pieces } from "../lib/generated/docs-data";
import "./globals.css";

export const metadata: Metadata = { title: { default: "Compfolio", template: "%s · Compfolio" } };

/**
 * Runs before first paint, so saved overrides never flash. The panel saves `{ ...overrides, vars }` where `vars` is
 * `overridesToCssVars` precomputed, so this script needs no contrast maths and duplicates only the tiny theme rule
 * (kept in step with `applyTheme` in make-it-yours.tsx). Data from a version outside `ACCEPTED_VERSIONS` (v1 and v2, as `migrateOverrides` reads) is ignored, only known variables are applied, and with nothing saved the system colour scheme is used so system-theme users don't flash light. Size is restored on hydration instead: the SizeProvider's own
 * wrapper element owns `data-size`, so an attribute on <html> would not reach the content.
 */
const RESTORE = `try{var r=document.documentElement,s=null;try{s=JSON.parse(localStorage.getItem("compfolio-overrides")||"null")}catch(e){}if(!s||${JSON.stringify(ACCEPTED_VERSIONS)}.indexOf(s.v)<0)s=null;var t=s&&(s.theme==="light"||s.theme==="dark")?s.theme:"system";if(s&&s.vars)${JSON.stringify(KNOWN_VARS)}.forEach(function(k){if(typeof s.vars[k]==="string")r.style.setProperty(k,s.vars[k])});if(s&&s.fluidHover===false)r.dataset.fluidHover="off";var h=location.hash.slice(1);if(location.pathname.indexOf(${JSON.stringify(PIECE_PATH_PREFIX)})===0&&${JSON.stringify(NON_DEFAULT_TABS)}.indexOf(h)>=0)r.dataset.tab=h;var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Server component: only the slice the client components need crosses the boundary.
  const groups = nav.map((g) => ({
    id: g.id,
    layer: g.layer,
    label: g.label,
    items: g.items.map(({ name, title, status }) => ({ name, title, status })),
  })) satisfies NavSlice;
  // What ⌘K ranks over: names, titles, keywords and descriptions, in sidebar order.
  const searchEntries = order.map((name) => {
    const { title, layer, description, keywords } = pieces[name];
    return { name, title, layer, description, keywords };
  });
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: RESTORE }} />
      </head>
      <body className="bg-background text-foreground min-h-screen antialiased">
        <Providers>
          <RightPanelProvider>
            <header className="bg-background sticky top-0 z-10 flex h-14 items-center justify-between gap-2 border-b px-2 sm:px-4">
              <div className="flex items-center gap-2">
                <MobileSidebar groups={groups} />
                <Link href="/" className="text-sm font-medium">
                  Compfolio
                </Link>
              </div>
              <div className="flex items-center gap-2 sm:gap-4">
                <ThemeToggle />
                <SiteSearch groups={groups} entries={searchEntries} />
              </div>
            </header>
            <div className="flex">
              <SiteSidebar groups={groups} />
              <div className="flex min-w-0 flex-1 flex-col lg:flex-row">
                <div className="mx-auto min-w-0 w-full max-w-3xl flex-1">{children}</div>
                <RightPanel />
                <MakeItYours />
              </div>
            </div>
          </RightPanelProvider>
        </Providers>
      </body>
    </html>
  );
}
