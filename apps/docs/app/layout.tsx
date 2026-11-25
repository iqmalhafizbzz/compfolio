import type { Metadata } from "next";
import Link from "next/link";
import { Providers } from "../components/providers";
import { PreviewControls } from "../components/preview-controls";
import "./globals.css";

export const metadata: Metadata = { title: "Compfolio" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-background text-foreground min-h-screen antialiased">
        <Providers>
          <header className="flex items-center justify-between gap-4 border-b px-6 py-3">
            <Link href="/" className="text-sm font-medium">
              Compfolio
            </Link>
            <PreviewControls />
          </header>
          {children}
        </Providers>
      </body>
    </html>
  );
}
