import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const config: NextConfig = {
  // Examples live in ../../ui and ../../system, outside this app.
  // Hosts used by next/image in the examples.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "avatar.vercel.sh" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  turbopack: { root: fileURLToPath(new URL("../..", import.meta.url)) },
};

export default config;
