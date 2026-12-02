import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Profile pictures and content images live in Supabase Storage (public buckets).
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" }],
  },
  // The Control Centre opens on Categories until Scopes 2–5 add more.
  async redirects() {
    return [
      { source: "/admin", destination: "/admin/categories", permanent: false },
      // The Fan Zone lives on the Polls tab for members.
      { source: "/fan-zone", destination: "/polls#fanzone", permanent: false },
    ];
  },
  // Tailwind runs through postcss.config.mjs (no custom CSS loader here).
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
