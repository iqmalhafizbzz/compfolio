import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

/** `COMPFOLIO_STATIC=1 next build` writes a static copy to `out/` for hosting the docs as plain files (every page is pre-rendered). */
const isStatic = process.env.COMPFOLIO_STATIC === "1";

const config: NextConfig = {
  // Examples live in ../../ui and ../../system, outside this app.
  // Hosts used by next/image in the examples.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "avatar.vercel.sh" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
    // Static hosting has no image optimiser.
    unoptimized: isStatic,
  },
  ...(isStatic ? { output: "export" as const } : {}),
  turbopack: { root: fileURLToPath(new URL("../..", import.meta.url)) },
};

export default config;
