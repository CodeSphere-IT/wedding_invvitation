import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The sandbox preview serves the app from *.e2b.app; without this Next blocks
  // its dev-only resources (HMR, source maps, dev fonts) as cross-origin.
  allowedDevOrigins: ["*.e2b.app", "*.vercel.app", "localhost", "127.0.0.1"],
  // The floating dev badge (and its "copy" button, which needs the Clipboard API
  // that sandboxed iframes block) is noise in the embedded preview.
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
