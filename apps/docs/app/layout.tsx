import type { Metadata } from "next";
import Link from "next/link";
import { Providers } from "../components/providers";
import { PreviewControls } from "../components/preview-controls";
import { RightPanel, RightPanelProvider } from "../components/right-panel";
import { MobileSidebar, SiteSidebar } from "../components/site-sidebar";
import { SiteSearch } from "../components/site-search";
import type { NavSlice } from "../components/nav-slice";
import { nav } from "../lib/generated/docs-data";
import "./globals.css";

export const metadata: Metadata = { title: "Compfolio" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Server component: only the slice the client components need crosses the boundary.
  const groups = nav.map((g) => ({
    layer: g.layer,
    label: g.label,
    items: g.items.map(({ name, title, status }) => ({ name, title, status })),
  })) satisfies NavSlice;
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-background text-foreground min-h-screen antialiased">
        <Providers>
          <RightPanelProvider>
            <header className="bg-background sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b px-4">
              <div className="flex items-center gap-2">
                <MobileSidebar groups={groups} />
                <Link href="/" className="text-sm font-medium">
                  Compfolio
                </Link>
              </div>
              <div className="flex items-center gap-4">
                <SiteSearch groups={groups} />
                <PreviewControls />
              </div>
            </header>
            <div className="flex">
              <SiteSidebar groups={groups} />
              <div className="flex min-w-0 flex-1 flex-col lg:flex-row">
                <div className="mx-auto min-w-0 w-full max-w-3xl flex-1">{children}</div>
                <RightPanel />
              </div>
            </div>
          </RightPanelProvider>
        </Providers>
      </body>
    </html>
  );
}
